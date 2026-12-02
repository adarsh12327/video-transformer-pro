# Browser editor deployment

The browser editor is in this folder and does not require the Flask server.

## Deploy free with Cloudflare

1. Push the `online-auto-editor` branch to GitHub.
2. In Cloudflare, open **Workers & Pages** and create a static site connected to this repository (or use the static-site deployment flow currently offered in your account).
3. Select branch `online-auto-editor`.
4. Set the project root / build output directory to `web`.
5. Leave the build command empty; this is a static HTML application.
6. Deploy, then test the live URL on both desktop and Android Chrome.

If the dashboard flow you see only offers a Workers application, use Cloudflare's current Workers Static Assets setup rather than deploying the Flask app to a Workers runtime.

## How editing works

- The HTML application is served as static files.
- FFmpeg WebAssembly is loaded from jsDelivr when the user starts an export.
- Video bytes are processed in the user's browser and are not uploaded to this repository or a processing server.
- The first version is a deterministic automatic editor (format crop + visual presets + audio keep/mute), not generative AI.
- A network connection is required to load FFmpeg WebAssembly the first time.

## Current practical limits

- The UI limits source files to 180 MB to reduce mobile-browser crashes. This is a safety limit, not a guarantee that every 180 MB file will process.
- 720p is the recommended mobile export. 1080p may be slow or exceed available memory on lower-end phones.
- Keep the browser tab open while rendering.
- The existing Flask + native FFmpeg app remains in the repository for local development and is not required by this static browser editor.

## Licensing

FFmpeg WebAssembly packages and FFmpeg components have their own licenses. Review the exact package/core license notices before public or commercial distribution, and provide the required notices for the selected build.
