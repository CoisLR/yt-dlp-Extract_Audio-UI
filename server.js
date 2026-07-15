import { spawn, exec } from 'child_process';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Ensure downloads folder exists
const downloadsDir = path.join(__dirname, 'downloads');
if (!fs.existsSync(downloadsDir)) {
    fs.mkdirSync(downloadsDir, { recursive: true });
}

// Serve static frontend
app.use(express.static(path.join(__dirname, 'public')));
// Serve static downloaded files
app.use('/downloads', express.static(downloadsDir));

app.use(express.json());

// Endpoint to open downloads folder in Finder
app.post('/api/open-downloads', (req, res) => {
    exec(`open "${downloadsDir}"`, (error) => {
        if (error) {
            console.error('Error opening downloads folder:', error);
            return res.status(500).json({ error: 'Could not open folder in Finder' });
        }
        res.json({ success: true });
    });
});

// SSE endpoint for downloading
app.get('/api/stream-download', async (req, res) => {
    const videoUrl = req.query.url;
    if (!videoUrl) {
        res.writeHead(400, { 'Content-Type': 'text/plain' });
        res.end('Missing URL');
        return;
    }

    // Set headers for Server-Sent Events
    res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
        'X-Accel-Buffering': 'no' // Prevent Nginx/reverse proxy buffering
    });

    // Helper to send SSE messages
    const sendSSE = (event, data) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    sendSSE('status', { message: 'Analyzing video...' });

    // Step 1: Get Video Metadata
    let videoId = null;
    let videoTitle = 'Unknown Title';
    let thumbnailUrl = '';
    let duration = 0;

    try {
        const metadataProcess = spawn('yt-dlp', [
            '--dump-json',
            '--no-playlist',
            videoUrl
        ]);

        let metadataBuffer = '';
        metadataProcess.stdout.on('data', (chunk) => {
            metadataBuffer += chunk;
        });

        let errorBuffer = '';
        metadataProcess.stderr.on('data', (chunk) => {
            errorBuffer += chunk;
        });

        const code = await new Promise((resolve) => {
            metadataProcess.on('close', resolve);
        });

        if (code === 0 && metadataBuffer.trim()) {
            const info = JSON.parse(metadataBuffer);
            videoId = info.id;
            videoTitle = info.title;
            thumbnailUrl = info.thumbnail || `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
            duration = info.duration;
            
            sendSSE('info', {
                id: videoId,
                title: videoTitle,
                thumbnail: thumbnailUrl,
                duration: duration
            });
        } else {
            console.warn('yt-dlp --dump-json exited with code:', code, errorBuffer);
            // Try to extract video ID from URL as fallback
            videoId = extractYouTubeId(videoUrl);
            if (!videoId) {
                sendSSE('error', { message: 'Could not resolve video information. Check video URL.' });
                res.end();
                return;
            }
            videoTitle = 'YouTube Video';
            thumbnailUrl = `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`;
            sendSSE('info', {
                id: videoId,
                title: videoTitle,
                thumbnail: thumbnailUrl,
                duration: 0
            });
        }
    } catch (err) {
        console.error('Error fetching metadata:', err);
        sendSSE('error', { message: 'Error analyzing video metadata: ' + err.message });
        res.end();
        return;
    }

    sendSSE('status', { message: 'Starting audio download...' });

    // Step 2: Download and Extract Audio
    // We use the unique videoId to name the output to avoid collisions.
    const outputPattern = path.join(downloadsDir, '%(title)s-[%(id)s].%(ext)s');

    const downloadProcess = spawn('yt-dlp', [
        '-f', 'ba/b',
        '-x',
        '--audio-format', 'mp3',
        '--audio-quality', '0',
        '--newline',
        '--no-playlist',
        '-o', outputPattern,
        videoUrl
    ]);

    // Read stdout line by line
    downloadProcess.stdout.on('data', (data) => {
        const lines = data.toString().split('\n');
        for (const line of lines) {
            if (!line.trim()) continue;
            
            // Send line as raw log
            sendSSE('log', { text: line });

            // Parse progress percentage
            // Pattern matches: [download]   2.3% of ~10.51MiB at  1.23MiB/s ETA 00:08
            // or: [download]  12.4% of 14.22MiB at 2.41MiB/s ETA 00:05
            const progressMatch = line.match(/\[download\]\s+(\d+(?:\.\d+)?)%\s+of\s+([~\w\.\/\s]+)\s+at\s+(\S+)\s+ETA\s+(\S+)/);
            if (progressMatch) {
                const percent = parseFloat(progressMatch[1]);
                const size = progressMatch[2].trim();
                const speed = progressMatch[3].trim();
                const eta = progressMatch[4].trim();

                sendSSE('progress', {
                    percent,
                    size,
                    speed,
                    eta
                });
            } else if (line.includes('[ExtractAudio]')) {
                sendSSE('status', { message: 'Extracting audio & converting to high quality MP3...' });
            }
        }
    });

    downloadProcess.stderr.on('data', (data) => {
        const text = data.toString();
        console.error('yt-dlp error output:', text);
        sendSSE('log', { text: `[Error] ${text}` });
    });

    downloadProcess.on('close', (code) => {
        if (code === 0) {
            // Find the file that matches the videoId in downloads/
            try {
                const files = fs.readdirSync(downloadsDir);
                const targetSuffix = `-[${videoId}].mp3`;
                const filename = files.find(file => file.endsWith(targetSuffix));

                if (filename) {
                    sendSSE('done', {
                        filename: filename,
                        downloadUrl: `/downloads/${encodeURIComponent(filename)}`
                    });
                } else {
                    sendSSE('error', { message: 'Could not locate downloaded MP3 file.' });
                }
            } catch (err) {
                sendSSE('error', { message: 'Error locating output file: ' + err.message });
            }
        } else {
            sendSSE('error', { message: `Audio extraction failed (exit code ${code}).` });
        }
        res.end();
    });

    // Handle client disconnect
    req.on('close', () => {
        console.log('Client closed SSE connection, killing download process');
        downloadProcess.kill();
    });
});

// Helper: Extract YouTube ID from URL (needed as fallback)
function extractYouTubeId(url) {
    const regex = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/|youtube\.com\/shorts\/)([^"&?\/\s]{11})/i;
    const match = url.match(regex);
    return match ? match[1] : null;
}

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
