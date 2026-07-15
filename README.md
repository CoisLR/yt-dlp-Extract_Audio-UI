# YouTube Audio Extractor UI

A sleek, responsive, and modern local web application to convert and extract high-quality MP3 audio from any YouTube video in seconds. The front-end design is modeled directly after the *YouTube Thumbnail Grabber* interface, featuring card-based layouts, micro-animations, and real-time step checkmarking.

## Features

- **Real-Time Step Checklisting**: Visually tracks when the backend is analyzing the stream, downloading audio tracks, or converting files.
- **Dynamic Progress Updates**: A smooth progress bar with live download speeds, file sizes, and remaining ETA calculated on the fly.
- **Collapsible Technical Logs Console**: View the raw, line-by-line output of the running `yt-dlp` shell process for debugging.
- **In-Browser Preview Player**: Preview the extracted audio stream immediately using a styled HTML5 player.
- **Desktop Finder Integration**: A button that immediately opens the local downloads directory in macOS Finder.

---

## Technologies Used

### Backend
- **Node.js**: Asynchronous event-driven JavaScript runtime.
- **Express**: Lightweight web server to serve frontend static assets, host downloaded MP3 files, and implement macOS integrations.
- **Server-Sent Events (SSE)**: Native streaming of real-time server events (logs, progress metrics, status changes) to the client over a persistent connection.
- **yt-dlp**: Command-line program utilized to stream, extract, and format audio streams from YouTube.
- **FFmpeg**: Multimedia framework utilized by `yt-dlp` to encode audio chunks into high-quality MP3 format.

### Frontend
- **HTML5 & CSS3**: Core application layout and styling.
- **Tailwind CSS**: Utility-first CSS framework for visual design.
- **Lucide Icons**: Sleek SVG vector icons.
- **Vanilla JavaScript**: Lightweight event handler mapping SSE streams to live DOM mutations.

---

## Prerequisites

Ensure you have the following installed on your machine:

1. **Node.js** (v18.0.0 or higher recommended)
2. **Python 3** (required by `yt-dlp`)
3. **yt-dlp** (command-line tool)
4. **FFmpeg** (required by `yt-dlp` for MP3 extraction)

### macOS Setup via Homebrew
You can install the requirements on a Mac easily using Homebrew:
```bash
brew install yt-dlp ffmpeg
```

---

## Installation

1. Navigate to the project root directory:
   ```bash
   cd /Users/cois/PycharmProjects/yt-dlp-Extract_Audio-UI
   ```
2. Install the Node.js dependencies:
   ```bash
   npm install
   ```

---

## Starting and Stopping the Application

### Starting the Server
To launch the backend server locally:
```bash
npm start
```
By default, the server runs at **`http://localhost:3000`**. Open this URL in any web browser.

### Stopping the Server
To stop the server running in your terminal window, press:
- **`Ctrl + C`** (Control + C)

If the server is running in the background (i.e. you do not have an open terminal showing the server output) or port `3000` is blocked, you can stop the process by running:
```bash
kill -9 $(lsof -t -i:3000)
```

---

## How to Use

1. **Paste Link**: Paste any valid YouTube link (standard video URL, short link, or YouTube Shorts link) into the input box.
2. **Extract Audio**: Click the **Extract Audio** button.
3. **Monitor Stream**: Watch the real-time progress update. You can click the **Technical Logs** panel header to toggle a detailed developer console view.
4. **Playback & Download**: Once completed, play the audio preview directly in your browser, or click **Download MP3** to save it locally.
5. **Open Folder**: Click **Open Downloads Folder** to immediately view the file inside Finder.

---

## Project Structure

- [`server.js`](file:///Users/cois/PycharmProjects/yt-dlp-Extract_Audio-UI/server.js): The backend server hosting SSE APIs and managing shell spawn threads.
- [`public/index.html`](file:///Users/cois/PycharmProjects/yt-dlp-Extract_Audio-UI/public/index.html): Client UI design and layout structure.
- [`public/index.js`](file:///Users/cois/PycharmProjects/yt-dlp-Extract_Audio-UI/public/index.js): Client-side event controller and DOM state machine.
- [`downloads/`](file:///Users/cois/PycharmProjects/yt-dlp-Extract_Audio-UI/downloads/): Folder where processed `.mp3` files are saved.
- [`package.json`](file:///Users/cois/PycharmProjects/yt-dlp-Extract_Audio-UI/package.json): Handles dependencies and application startup command.
