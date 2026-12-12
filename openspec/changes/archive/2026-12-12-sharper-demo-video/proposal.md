## Why

Raymond: "the video quality is kinda low and the narration says resume
wrong". Since the last cut the extension's review also moved into Chrome's
side panel, which the old recording couldn't show.

## What Changes

- `test/browser/screencast.mjs` records a tab as Chrome's JPEG frames at
  twice the pixels and joins them with ffmpeg; `demo.mjs` and `live.mjs` use
  it instead of Playwright's low-bitrate `recordVideo`. The cut is 1920x1200.
- While the extension works, the demo narrows the page and lays the side
  panel's recording beside it; `live.mjs` records page and panel side by side.
- `demo-tts.py` says "résumé" for "resume" (captions unchanged).
- The test applicant's resume reads like a real one (phone, place, more
  experience), so a live take shows the right phone and a fair ATS score.
- New video in `frontend/public/demo/` (85 s, practice pages).

## Impact

- `extension/test/browser/{screencast,demo,live,harness,stack}.mjs`,
  `demo-tts.py`, `frontend/public/demo/`, `frontend/docs/demo-video.md`,
  `extension/README.md`, `README.md`, `demo/page.tsx`.
