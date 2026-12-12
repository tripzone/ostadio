# Ostadio

Guitar class recordings, organized by lesson. Each lesson tile holds one or more videos, a
description, tags and (soon) fretboard chord diagrams.

Live at https://ostadio-app.web.app · Firebase project `ostadio-app` · everything in `us-east1`.

## How it works

- **Auth** — Google sign-in. Access is an allowlist in `members/{email}` with a role:
  `owner` (manages members), `editor` (uploads and edits), `viewer` (watches).
- **Upload** — the browser reads the recording date and duration from the file's `mvhd` box
  (`src/lib/videoMetadata.ts`), creates `lessons/{id}/videos/{videoId}` with
  `status: 'uploading'`, and uploads the original to `videos/{lessonId}/{videoId}/original.*`.
- **Conversion** — `processVideo` (Storage trigger) queues `transcodeVideo` (task queue,
  30-min limit), which makes a 720p H.264 `playback.mp4` (HDR tone-mapped to SDR) and
  `thumb.jpg`, marks the video `ready`, and moves the original to Archive storage.
- **Cleanup** — deleting a video or lesson doc removes its files (`cleanupVideo`,
  `cleanupLesson`).
- **Search** — all lessons and videos are loaded once and searched in the browser with Fuse.js.

## Develop

```sh
npm install && (cd functions && npm install)
npm run dev          # against production Firebase (.env)
npm run emulators    # or set VITE_USE_FIREBASE_EMULATORS=true in .env
```

## Deploy

```sh
npm run deploy                         # everything
npx firebase deploy --only hosting     # just the web app
```
