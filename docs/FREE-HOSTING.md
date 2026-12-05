# RANKLAB free hosting plan

## Selected architecture

```text
Visitor's browser
  ├── Loads the static RANKLAB website from Cloudflare Pages
  ├── Saves editable project JSON in that browser's local storage
  └── Encodes MP4 locally with Mediabunny + the browser WebCodecs API

Cloudflare Pages
  └── Serves HTML, CSS, JavaScript and static assets

No always-on rendering server is deployed.
No GC CHAOS code, secrets, database or webhook is shared.
```

## Why this stays within a free hosting model

The current application is a static site. Cloudflare Pages can host static sites on its Free plan and publish static Next.js exports. Browser rendering removes the need to keep an FFmpeg server running 24/7. Mediabunny writes MP4 files in the browser and uses WebCodecs for hardware-accelerated encoding where supported.

The free plan still has platform limits (for example build quotas and asset constraints), so RANKLAB should stay within the published Cloudflare Pages Free plan limits. The app does not need Workers requests, server-side rendering, D1 or R2 for the current local-only milestone.

## Deploy to Cloudflare Pages

1. Create a separate GitHub repository named `ranklab`. Do not use the `gc-chaos-bot` repository.
2. Push the contents of this folder to that repository. The `ranklab` folder itself should be the repository root (so `package.json` is at the top level).
3. Sign in to Cloudflare and open **Workers & Pages**.
4. Create a Pages application and connect the new `ranklab` GitHub repository.
5. Use these build settings:

   | Setting | Value |
   |---|---|
   | Framework preset | Next.js (Static HTML Export) |
   | Build command | `npm run build` |
   | Build output directory | `out` |
   | Root directory | `/` |
   | Node version | `22` (set `NODE_VERSION` to `22` if the build environment needs it) |

6. Save and deploy. Cloudflare will provide a `*.pages.dev` address.
7. Open the deployed site in desktop Chrome or Edge and test creating a project and exporting a short MP4.

Cloudflare's official static-export guide documents the Next.js build command and `out` directory: https://developers.cloudflare.com/pages/framework-guides/nextjs/deploy-a-static-nextjs-site/.

## Browser export details

- RANKLAB uses Mediabunny to create an MP4 container and encode the video through WebCodecs.
- The video is rendered locally from ranking entries and browser-stored uploaded images/videos. No video is uploaded to a rendering server.
- H.264/AVC encoder availability depends on the browser/device. The export checks for a supported encoder and shows an error if one is unavailable.
- The page must remain open during rendering. A browser cannot continue a render after the tab/browser is closed or the device is asleep.
- The current renderer creates an intro, overlays the rank number and item name over each uploaded image/video, and adds an outro. Original clip audio, music, transitions and the full timeline editor remain future work.

## Data and privacy limitations in this milestone

Project state is saved using local storage in the browser profile. This has no database bill, but it is not cloud backup:

- Projects do not sync to another device or browser profile.
- Clearing site data can delete locally saved projects.
- There is no sign-in or multi-user project access yet.

A later optional cloud-sync milestone can use Cloudflare Workers + D1 (project metadata) and R2 (uploaded media) within their free allowances. Those services should only be added after authentication and ownership checks are implemented. Do not expose an unauthenticated public D1/R2 API.

## No-cost guardrails

- Keep the Cloudflare account on the Free plan.
- Do not enable paid Workers, paid build add-ons, paid storage tiers, or paid third-party APIs.
- If a service asks to upgrade or add billing, stop before confirming. Static Pages hosting does not require adding a credit card for an always-on application server.
- The browser renderer uses the visitor's device resources; it does not incur a cloud rendering charge.

## Separation checklist

- [ ] New GitHub repository: `ranklab`.
- [ ] New Cloudflare Pages project: `ranklab`.
- [ ] No Telegram token or webhook secret in `.env` or Cloudflare variables.
- [ ] No GC CHAOS Durable Object binding or SQLite database configured.
- [ ] Do not change the existing `gc-chaos-bot` Pages/Workers project.
