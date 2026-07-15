// Initialize Lucide Icons
lucide.createIcons();

// DOM Elements - States
const inputState = document.getElementById('input-state');
const processingState = document.getElementById('processing-state');
const resultState = document.getElementById('result-state');

// DOM Elements - Input Form
const form = document.getElementById('extraction-form');
const urlInput = document.getElementById('youtube-url');
const errorContainer = document.getElementById('error-message');
const errorText = document.getElementById('error-text');

// DOM Elements - Processing
const videoPreviewCard = document.getElementById('video-preview-card');
const videoThumbnail = document.getElementById('video-thumbnail');
const videoTitle = document.getElementById('video-title');
const videoDuration = document.getElementById('video-duration');
const currentStatus = document.getElementById('current-status');
const progressPercentLabel = document.getElementById('progress-percent-label');
const progressBarContainer = document.getElementById('progress-bar-container');
const progressBar = document.getElementById('progress-bar');
const progressMetrics = document.getElementById('progress-metrics');
const metricSpeed = document.getElementById('metric-speed');
const metricSize = document.getElementById('metric-size');
const metricEta = document.getElementById('metric-eta');

// DOM Elements - Steps
const stepAnalyze = document.getElementById('step-analyze');
const stepDownload = document.getElementById('step-download');
const stepConvert = document.getElementById('step-convert');

// DOM Elements - Logs
const toggleLogsBtn = document.getElementById('toggle-logs-btn');
const logsChevron = document.getElementById('logs-chevron');
const logsContainer = document.getElementById('logs-container');
const logsContent = document.getElementById('logs-content');

// DOM Elements - Results
const resultThumbnail = document.getElementById('result-thumbnail');
const resultTitle = document.getElementById('result-title');
const resultFilename = document.getElementById('result-filename');
const audioPlayer = document.getElementById('audio-player');
const downloadLink = document.getElementById('download-link');
const openFinderBtn = document.getElementById('open-finder-btn');
const cancelBtn = document.getElementById('cancel-btn');
const resetBtn = document.getElementById('reset-btn');

// DOM Elements - Modal Alert
const customAlert = document.getElementById('custom-alert');
const alertContent = document.getElementById('alert-content');
const alertMessage = document.getElementById('alert-message');
const closeAlertBtn = document.getElementById('close-alert-btn');

// State
let eventSource = null;
let activeVideoMetadata = null;

// Helpers
function formatDuration(seconds) {
    if (!seconds) return 'Unknown';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) {
        return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function showError(message) {
    errorText.textContent = message;
    errorContainer.classList.remove('hidden');
}

function hideError() {
    errorContainer.classList.add('hidden');
}

function showCustomAlert(message) {
    alertMessage.textContent = message;
    customAlert.classList.remove('hidden');
    setTimeout(() => {
        alertContent.classList.remove('scale-95', 'opacity-0');
        alertContent.classList.add('scale-100', 'opacity-100');
    }, 10);
}

function hideCustomAlert() {
    alertContent.classList.remove('scale-100', 'opacity-100');
    alertContent.classList.add('scale-95', 'opacity-0');
    setTimeout(() => {
        customAlert.classList.add('hidden');
    }, 200);
}

closeAlertBtn.addEventListener('click', hideCustomAlert);

// Helper to set visual state of processing steps
function updateStepUI(stepEl, status) {
    // status: 'pending', 'active', 'complete'
    let iconHTML = '';
    let textClass = '';

    if (status === 'pending') {
        iconHTML = '<i data-lucide="circle" class="w-4 h-4 mr-2.5 shrink-0 text-slate-300"></i>';
        textClass = 'text-slate-400';
    } else if (status === 'active') {
        iconHTML = '<div class="loader w-4 h-4 mr-2.5 shrink-0" style="width:16px; height:16px; border-width:2px;"></div>';
        textClass = 'text-slate-800 font-medium';
    } else if (status === 'complete') {
        iconHTML = '<i data-lucide="check-circle-2" class="w-4 h-4 mr-2.5 shrink-0 text-green-500"></i>';
        textClass = 'text-slate-500';
    }

    // Get the label text
    const labelSpan = stepEl.querySelector('span');
    const labelText = labelSpan ? labelSpan.textContent : '';

    stepEl.className = `flex items-center text-sm ${textClass}`;
    stepEl.innerHTML = `${iconHTML}<span>${labelText}</span>`;
    
    // Refresh newly added icons
    lucide.createIcons({
        attrs: {
            class: 'w-4 h-4 mr-2.5 shrink-0'
        }
    });
}

// Clear UI and go back to input state
function resetUI() {
    if (eventSource) {
        eventSource.close();
        eventSource = null;
    }
    activeVideoMetadata = null;
    
    // Reset forms & containers
    urlInput.value = '';
    logsContent.textContent = '';
    progressBar.style.width = '0%';
    progressPercentLabel.textContent = '0%';
    
    // Reset step styles
    updateStepUI(stepAnalyze, 'pending');
    updateStepUI(stepDownload, 'pending');
    updateStepUI(stepConvert, 'pending');

    // Show/Hide divs
    hideError();
    inputState.classList.remove('hidden');
    processingState.classList.add('hidden');
    resultState.classList.add('hidden');
    
    // Reset layout details
    videoPreviewCard.classList.add('hidden');
    progressBarContainer.classList.add('hidden');
    progressMetrics.classList.add('hidden');
    progressPercentLabel.classList.add('hidden');
    
    // Clear audio elements
    audioPlayer.src = '';
}

// Form Submit Handler (Initiate Extraction)
form.addEventListener('submit', (e) => {
    e.preventDefault();
    hideError();

    const videoUrl = urlInput.value.trim();
    if (!videoUrl) return;

    // Transition states
    inputState.classList.add('hidden');
    processingState.classList.remove('hidden');

    // Reset components
    logsContent.textContent = 'Connecting to backend extractor...\n';
    progressBar.style.width = '0%';
    progressPercentLabel.textContent = '0%';
    updateStepUI(stepAnalyze, 'active');
    updateStepUI(stepDownload, 'pending');
    updateStepUI(stepConvert, 'pending');

    // Connect to SSE Endpoint
    const streamUrl = `/api/stream-download?url=${encodeURIComponent(videoUrl)}`;
    eventSource = new EventSource(streamUrl);

    eventSource.addEventListener('info', (event) => {
        const info = JSON.parse(event.data);
        activeVideoMetadata = info;
        
        // Show video info preview
        videoTitle.textContent = info.title;
        videoDuration.textContent = `Duration: ${formatDuration(info.duration)}`;
        videoThumbnail.src = info.thumbnail;
        videoPreviewCard.classList.remove('hidden');
    });

    eventSource.addEventListener('status', (event) => {
        const data = JSON.parse(event.data);
        currentStatus.textContent = data.message;
        
        if (data.message.includes('Analyzing')) {
            updateStepUI(stepAnalyze, 'active');
        } else if (data.message.includes('Starting audio download')) {
            updateStepUI(stepAnalyze, 'complete');
            updateStepUI(stepDownload, 'active');
            
            // Show metrics and progress bar
            progressBarContainer.classList.remove('hidden');
            progressMetrics.classList.remove('hidden');
            progressPercentLabel.classList.remove('hidden');
        } else if (data.message.includes('Extracting audio')) {
            updateStepUI(stepAnalyze, 'complete');
            updateStepUI(stepDownload, 'complete');
            updateStepUI(stepConvert, 'active');
            
            // Lock progress bar at 100% since download is complete
            progressBar.style.width = '100%';
            progressPercentLabel.textContent = '100%';
            progressMetrics.classList.add('hidden');
        }
    });

    eventSource.addEventListener('progress', (event) => {
        const data = JSON.parse(event.data);
        
        // Update bar
        progressBar.style.width = `${data.percent}%`;
        progressPercentLabel.textContent = `${Math.round(data.percent)}%`;

        // Update stats labels
        metricSpeed.innerHTML = `<span class="font-medium text-slate-600">Speed:</span> ${data.speed}`;
        metricSize.innerHTML = `<span class="font-medium text-slate-600">Size:</span> ${data.size}`;
        metricEta.innerHTML = `<span class="font-medium text-slate-600">ETA:</span> ${data.eta}`;
    });

    eventSource.addEventListener('log', (event) => {
        const data = JSON.parse(event.data);
        logsContent.textContent += data.text + '\n';
        // Auto scroll to bottom of logs
        logsContainer.scrollTop = logsContainer.scrollHeight;
    });

    eventSource.addEventListener('done', (event) => {
        const data = JSON.parse(event.data);
        eventSource.close();

        updateStepUI(stepConvert, 'complete');
        currentStatus.textContent = 'Done!';

        // Populate results
        resultTitle.textContent = activeVideoMetadata ? activeVideoMetadata.title : 'Extracted Track';
        resultFilename.textContent = data.filename;
        resultThumbnail.src = activeVideoMetadata ? activeVideoMetadata.thumbnail : 'https://images.unsplash.com/photo-1614680376593-902f74fa0d41?w=128';
        audioPlayer.src = data.downloadUrl;
        downloadLink.href = data.downloadUrl;

        // Transition states
        setTimeout(() => {
            processingState.classList.add('hidden');
            resultState.classList.remove('hidden');
        }, 600);
    });

    eventSource.addEventListener('error', (event) => {
        let msg = 'An error occurred during audio extraction.';
        try {
            const data = JSON.parse(event.data);
            msg = data.message || msg;
        } catch(e) {}
        
        eventSource.close();
        resetUI();
        showError(msg);
    });

    eventSource.onerror = () => {
        eventSource.close();
        resetUI();
        showError('Network error or connection lost with the server.');
    };
});

// Logs toggle transition
toggleLogsBtn.addEventListener('click', () => {
    const isHidden = logsContainer.classList.contains('hidden');
    if (isHidden) {
        logsContainer.classList.remove('hidden');
        logsChevron.classList.add('rotate-180');
        // Auto scroll to bottom
        logsContainer.scrollTop = logsContainer.scrollHeight;
    } else {
        logsContainer.classList.add('hidden');
        logsChevron.classList.remove('rotate-180');
    }
});

// Cancel extraction handler
cancelBtn.addEventListener('click', () => {
    resetUI();
});

// Reset results state handler
resetBtn.addEventListener('click', () => {
    resetUI();
});

// Open downloads folder in macOS Finder
openFinderBtn.addEventListener('click', async () => {
    try {
        const response = await fetch('/api/open-downloads', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' }
        });
        const data = await response.json();
        if (!response.ok || !data.success) {
            showCustomAlert('Failed to open downloads folder on server.');
        }
    } catch (err) {
        console.error('Error triggering Finder open:', err);
        showCustomAlert('Error connecting to backend to open Finder: ' + err.message);
    }
});
