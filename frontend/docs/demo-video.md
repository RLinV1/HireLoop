# The demo video

The "See HireLoop work" page at `/demo` (`src/app/(landing)/demo/page.tsx`,
linked on its own at the bottom of the footer; it left the home page on
2026-12-12) shows `src/app/(landing)/demo-video.tsx`, which plays `public/demo/hireloop-demo.mp4` muted and looping, captions burned in, with `public/demo/hireloop-demo-poster.jpg`
as its poster. Both are files the app serves itself; nothing loads from
another host.

## Record it again

1. Start the whole stack with the local model and pull it once:

   ```bash
   docker compose -f selfhost/docker-compose.yml up -d --build --wait
   docker compose -f selfhost/docker-compose.yml exec ollama ollama pull qwen3.5:4b
   ```

   Let the `jobs` service finish a round first, so the Jobs page has postings
   with descriptions. Stop it while recording
   (`docker compose -f selfhost/docker-compose.yml stop jobs`): its keyword
   reading shares the one local model and slows Tailor and the cover letter.

2. For the voice (optional; without it the video has captions only), make
   a Python environment with `kokoro-onnx` and `soundfile`, and download
   `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the kokoro-onnx project's
   `model-files-v1.0` GitHub release into one folder. The voice runs on your
   computer (`extension/test/browser/demo-tts.py`).

3. Record (from `extension/`, with ffmpeg on PATH for the MP4):

   ```bash
   DEMO_TTS_PYTHON=/path/to/venv/bin/python DEMO_TTS_MODELS=/path/to/kokoro \
   CHROME_PATH=/path/to/chromium npm run demo -- ../demo-out
   ```

   It signs up a fresh account, so every run starts clean, and keeps it.
   Setup (sign-up, the first onboarding questions) and every model wait are
   recorded but cut from the MP4, so the cut is about 85 seconds. Each
   caption is also spoken, and holds on screen as long as its line. The
   lines are `LINES` in `demo.mjs`. Output: `hireloop-demo.mp4` (1920x1200),
   `hireloop-demo-poster.jpg`, the raw recordings (`-page.mp4`, `-panel.mp4`,
   `-raw.mp4`), `timeline.json` (cuts, where each line falls, when the side
   panel shows) and one PNG per scene.

   **Sharp frames.** `test/browser/screencast.mjs` records each tab as
   Chrome's own JPEG frames at twice the pixels (deviceScaleFactor 2) and
   joins them with ffmpeg. Playwright's `recordVideo` encodes VP8 at a low
   fixed bitrate, and its text came out soft (Raymond, 2026-12-12).

   **The side panel.** The review lives in Chrome's side panel, which a page
   recording doesn't hold. While the extension works, `demo.mjs` narrows the
   page to 1020 px and records the side panel page (420 px) too, then lays it
   over the right edge (`withPanel`).

   **The voice.** `demo-tts.py` speaks "resume" as "résumé" (`SAY_AS`):
   Kokoro reads the plain word as the verb. Captions keep the plain
   spelling.

4. Copy the MP4 and the poster to `frontend/public/demo/`. Keep the MP4
   under about 15 MB: it ships in the repo and in the web image.

## A real posting

`test/browser/live.mjs <posting URL>` with `RECORD=<file.mp4>` (needs ffmpeg) records the
extension filling a real public posting with a made-up test applicant, then
scrolling through the filled form. It blocks every request to the job site
that is not a GET or HEAD, or a GraphQL query that only reads (`ALLOW_UPLOAD=1` lets the resume file through, so the
page shows no upload error), so no application is sent, and never presses
Submit. Run it on your own computer (hiring-system hosts are usually blocked
in a cloud sandbox) and only on a posting the owner of the demo chose. On
Ashby, use the posting's `/application` URL.

`live.mjs` records the page and the side panel side by side (1920x1200,
needs ffmpeg). An Ashby take of Quora's Full Stack Software Engineer posting
was in the video from 2026-12-12 until the side panel and the sharper
recording replaced it; the current video uses the practice pages. To put a
real posting back, cut the take from just before the fill to the end of the
scroll, burn a caption per line (dark rounded box, Inter 30 px at 1920 wide,
bottom center) and a corner label "Real posting: ... Made-up test
applicant. Nothing is submitted.", speak the lines with `demo-tts.py`, and
join it between the practice-page parts with ffmpeg's concat demuxer (encode
every part the same first: H.264, 25 fps, AAC mono 24 kHz).

## Rules

- The practice pages (`test/fixtures/demo-application.html`,
  `demo-create-account.html`, a made-up company with no hiring system's
  branding) say so on screen. A real posting goes in only through
  `live.mjs`, as above, and says so on screen too.
- The extension never presses Submit or Create Account in the recording;
  `demo.mjs` fails a step if a fixture saw a submit.
- Nothing in the video is staged: every result is what the stack and the
  local model produced on that run.
