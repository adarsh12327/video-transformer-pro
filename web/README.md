# Browser editor deployment

The browser editor is in this folder. It uses Vite to bundle the FFmpeg worker locally; the video itself is processed on the visitor's device.

## Deploy free with Cloudflare Pages

1. Push the `online-auto-editor` branch to GitHub.
2. In Cloudflare, open **Workers & Pages** and create a Pages project connected to this repository.
3. Select branch `online-auto-editor`.
4. Set **Root directory** to `web`.
5. Set **Build command** to `npm run build`.
6. Set **Build output directory** to `dist`.
7. Deploy, then test the live URL on Android Chrome and desktop browsers.

No Flask server or environment variables are required for this browser-only version. Cloudflare's current static hosting limits and terms should be reviewed before public launch.

## Local frontend development

From the repository root:

```bash
cd web
npm install
npm run dev
```

For a production build:

```bash
npm run build
npm run preview
```

## How editing works

- The HTML/CSS/JavaScript app is built with Vite.
- FFmpeg WebAssembly runs in a browser worker; the worker wrapper is bundled with the app.
- The FFmpeg core JS/WASM files are fetched from jsDelivr when the user starts an export.
- Video bytes are processed in the user's browser and are not uploaded to our server.
- The first version is a deterministic automatic editor (format crop + visual presets + audio keep/mute), not generative AI.
- An internet connection is required to load the FFmpeg core the first time.

## Current practical limits

- The UI limits source files to 180 MB to reduce mobile-browser crashes. This is not suitable for every 1–2 hour source video; long-video support depends on file size, browser memory, and device capability. This is a safety limit, not a guarantee that every 180 MB file will process.
- 720p is the recommended mobile export. 1080p may be slow or exceed available memory on lower-end phones.
- Keep the browser tab open while rendering.
- The existing Flask + native FFmpeg app remains in the repository for local development and is not required by this static browser editor.

## Licensing notice

`@ffmpeg/ffmpeg` is MIT-licensed; the selected `@ffmpeg/core@0.12.10` package is GPL-2.0-or-later. The core includes FFmpeg and codec components with their own license terms. Before public or commercial distribution, include the required GPL license and corresponding-source notices and review codec/patent obligations. See the [FFmpeg WebAssembly project](https://github.com/ffmpegwasm/ffmpeg.wasm) and [core package license](https://www.npmjs.com/package/@ffmpeg/core).
