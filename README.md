# RANKLAB — ranking your own edits

RANKLAB is a standalone ranking-video studio. It is kept completely separate from the existing `gc-chaos-bot` project.

## Run locally on Windows

Requirements: Node.js 20.9+ (Node 22 recommended) and npm.

1. Extract this folder to a separate location, for example:
   `C:\Users\Asus\Projects\ranklab`
2. Open PowerShell inside the `ranklab` folder.
3. Run:

   ```powershell
   npm.cmd install
   npm.cmd run dev
   ```

4. Open `http://localhost:3000`.

If PowerShell blocks `npm`, use `npm.cmd` as above.

## What works in this update

- The existing dark RANKLAB design, now using Montserrat typography.
- Create a blank ranking project, then upload your own edits and clips.
- Select multiple video clips or images at once. Each file becomes one ranked item; its filename is used as the starting name.
- Upload or replace media on an individual rank.
- Reorder ranked items with the up/down arrows. The first item is `#01`; numbers update when items are reordered.
- Edit each rank's name and optional description.
- Preview the actual image/video with the rank number and name overlaid at the top.
- Set the overlay colour with the colour picker. The colour applies to the rank number, ranked name and intro/outro title.
- Black canvas/background when a scene has no uploaded media.
- Project metadata is stored in localStorage; uploaded media files are stored separately in IndexedDB in the same browser profile.
- Browser-based MP4 export includes the uploaded clip/image visuals, ranking overlays, intro and outro.
- Export aspect ratios: 9:16, 16:9 and 1:1; 720p/1080p; 24/30/60 FPS.

Supported uploads include MP4, WebM, MOV, JPG, PNG, WebP and GIF. The starter limits each file to 500 MB, but actual browser storage quotas can be lower. MOV and some MP4/WebM codecs may not play in every browser; current desktop Chrome or Edge is the recommended test environment.

## Current limitations

- This version renders the visual frames from uploaded media. Original audio from uploaded clips is not mixed into the MP4 yet.
- A multi-track timeline, music controls, clip trimming, transitions, undo/redo, AI generation, authentication, cloud project sync and team sharing are later milestones.
- Projects and media live in the current browser profile only. They do not sync between devices or users. Clearing browser site data may delete them, so keep backup copies of your original edits.
- Browser MP4/H.264 encoding depends on WebCodecs support and device resources. Large projects and 1080p/60 FPS can use substantial memory and CPU.
- Keep the editor tab open while exporting. If the tab closes or the device sleeps, the browser render stops.

## Free 24/7 deployment

This is designed for static hosting on Cloudflare Pages and browser-side rendering, so it does not need a paid always-on video server. See [docs/FREE-HOSTING.md](docs/FREE-HOSTING.md). The published site can stay available while your PC is off; a user's browser does the rendering only when they export.

## Isolation from GC CHAOS

- Keep this folder separate from `gc-chaos-bot`.
- Do not copy Telegram bot tokens, webhook secrets, Cloudflare Worker secrets, Durable Object bindings or bot databases into RANKLAB.
- RANKLAB does not import the Telegram bot's code or call its Worker.
- Use a separate Git repository and a separate Cloudflare Pages project for RANKLAB.

## Checks

```powershell
npm.cmd run check
npm.cmd run build
```

The source syntax was checked in the build environment. A full dependency install and Next.js production build still need to be run on your PC because package installation could not complete in this environment.
