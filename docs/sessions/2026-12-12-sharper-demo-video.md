# 2026-12-12: a sharper demo video with the side panel

Raymond: "the video quality is kinda low and the narration says resume wrong".

## What changed

- `screencast.mjs` (CDP `Page.startScreencast`, JPEG q92 at 2x) replaces
  Playwright's `recordVideo` in `demo.mjs` and `live.mjs`. Output 1920x1200.
- The review is in Chrome's side panel now (PR #71). `demo.mjs` narrows the
  page to 1020 px while the extension works and overlays the side panel's
  recording (420 px) on the right; `live.mjs` records both side by side.
- `demo-tts.py` `SAY_AS`: "resume" is spoken "résumé" (Kokoro said re-ZOOM).
- `stack.mjs` test resume: full header (phone before email) and more
  experience. A live Ashby take showed phone = the email's digits (fixed in
  the API too, PR #78) and an ATS score of 10.
- New 85 s video from practice pages.

## Gotchas

- In the sandbox the api image is built by the `migrate` service:
  `docker compose build api web` skips it, so the API stayed old. Use
  `docker compose build migrate web`.
- `demo.mjs` must run in a background shell with a long timeout: encoding
  ~19k frames takes minutes, and a killed ffmpeg exits 255 with no message.

## Left

- A real-posting take (Ashby) with the side panel, on Raymond's PC (offline
  when this was done), spliced in as `frontend/docs/demo-video.md` says.
- The resume reading in the demo says "Read by rules only, because no AI
  model answered": the 4b model was slow; check Settings > AI Models.
