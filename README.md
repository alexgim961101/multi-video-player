# Multi-Video Player

A powerful, browser-based multi-video player built with **React**, **TypeScript**, and **Vite**.  
Easily drag and drop multiple local video files to play, analyze, and control them simultaneously.

## ✨ Key Features

### 1. Advanced Layout Modes
- **Grid Mode**: Automatically arranges videos in a structured grid (e.g., 2x2, 3x3). Videos auto-fit to their cells.
- **Custom Mode**: Free-form canvas where you can drag and drop videos anywhere, resize them, and arrange them freely.

### 2. Smart Selection & Controls
- **Multi-Selection**: Click videos to select. Click multiple to additive select. Toggle selection by clicking again.
- **Shortcuts**:
    - `Spacebar`: Global Play/Pause.
    - `Arrow Keys`: Seek (±10s) and Speed Control (±0.1x) for **all selected** videos (or global if none selected).
    - `Ctrl + Arrows`: Rotate videos.
- **Global Sync**: Control playback and speed for all videos simultaneously when nothing is selected.

### 3. Drag & Drop
- Drop video files directly onto the browser.
- In **Custom Mode**, the video appears exactly where your cursor drops it.
- In **Grid Mode**, drop videos into specific grid slots.

### 4. Precise Playback
- Visual progress bar on every video for easy seeking.
- Playback speed from **0.1x to 10.0x**.
- **Zoom/Resize**: Resize handles (Custom Mode) and container fit (Grid Mode).

---

## 🚀 Getting Started

### Prerequisites
- Node.js (v18 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/your-username/multi-video-player.git
   cd multi-video-player
   ```

2. Install dependencies:
   ```bash
   npm install
   # or
   yarn install
   ```

3. Start the development server:
   ```bash
   npm run dev
   # or
   yarn dev
   ```

4. Open your browser at `http://localhost:5173`.

---

## 🎮 Controls Guide

### Mouse
- **Left Click**: Select video (Blue border).
- **Drag**: Move video (Custom Mode).
- **Resize Handle**: Resize video (Bottom-right corner in Custom Mode).
- **Background Click**: Deselect all videos.

### Keyboard Shortcuts

| Key | Action | Context |
| :--- | :--- | :--- |
| **Spacebar** | Play/Pause All | Global |
| **← / →** | Seek -10s / +10s | Selected / Global |
| **↑ / ↓** | Speed +0.1x / -0.1x | Selected / Global |
| **Ctrl + ← / →** | Rotate -5° / +5° | Selected |
| **F1** | Show Help Modal | Global |

---

## 🛠️ Technology Stack
- **Core**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS
- **Interactions**: `react-draggable`, `react-resizable`
- **Icons**: Lucide React

## 📄 Documentation
For more detailed information, check the `docs/` folder:
- [Product Requirements (PRD)](docs/PRD.md)
- [Technical Specification](docs/Tech_Spec.md)
