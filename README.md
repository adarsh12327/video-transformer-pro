# Video Transformer Studio Pro

A video editing project with two execution paths:

- **Online browser editor:** `web/` — a static, browser-based automatic editor using FFmpeg WebAssembly. Video processing happens on the visitor's device; no Flask processing server is required.
- **Local editor:** the existing Flask + native FFmpeg application in `app.py`, designed for Termux or desktop use.

## Online browser editor

See [web/README.md](web/README.md) for deployment instructions.

Current browser MVP:
- Upload one video and preview it
- Automatic Natural, Cinematic, and Vibrant looks
- Reels/Shorts (9:16), YouTube (16:9), and square (1:1) output
- 720p and 1080p export
- Keep or mute original audio
- Local browser rendering and MP4 download

The current browser version uses deterministic presets; it is not yet an AI scene-understanding editor. Smart scene detection, silence removal, captions, beat matching, and highlight selection are future development phases.

## Local editor requirements

- Python 3.10+
- Flask (install with `pip install -r requirements.txt`)
- FFmpeg and FFprobe available on PATH

## Run locally with Termux

```bash
pkg update
pkg install python ffmpeg
pip install -r requirements.txt
python app.py
```

Open `http://127.0.0.1:5000` in the phone browser.

## Local editor features

- Browser video preview before processing
- Trim start/end times
- Multiple video filters
- Merge up to five clips
- Optional text watermark
- FFmpeg processing progress
- 480p, 720p, 1080p and 4K output
- 16:9, 9:16 and 1:1 aspect ratios
- Download history

## Safety and privacy

- The Flask server binds to localhost only. Do not expose it directly to the public internet without authentication, upload controls, rate limits, and production hardening.
- The online browser editor processes the selected video locally in the browser; the source video is not sent to our server.
- Only edit videos you own or are authorized to use.
