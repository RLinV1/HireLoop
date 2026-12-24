# The demo video

This is the recorded tour on the `/demo` page. The animated film is
separate: `demo-film.md`.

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
   docker compose -f selfhost/docker-compose.yml exec ollama ollama run qwen3.5:4b "$(cat README.md) Summarize this."
   ```

   The last line loads the model with a long request. The first one can take
   longer than the app waits for an answer, and Tailor then fails. A GPU
   makes the recording much faster.

   Let the `jobs` service finish a round first, so the Jobs page has postings
   with descriptions. Stop it while recording
   (`docker compose -f selfhost/docker-compose.yml stop jobs`): its keyword
   reading shares the one local model and slows Tailor and the written answer.

2. For the voice (optional; without it the video has captions only), make
   a Python environment with `kokoro-onnx` and `soundfile`, and download
   `kokoro-v1.0.onnx` and `voices-v1.0.bin` from the kokoro-onnx project's
   `model-files-v1.0` GitHub release into one folder. The voice runs on your
   computer (`extension/test/browser/demo-tts.py`).

3. Record (from `extension/`, with ffmpeg on PATH for the MP4):

   ```bash
   DEMO_POSTINGS=<apply link>,<apply link> \
   DEMO_TTS_PYTHON=/path/to/venv/bin/python DEMO_TTS_MODELS=/path/to/kokoro \
   CHROME_PATH=/path/to/chromium npm run demo -- ../demo-out
   ```

   `DEMO_POSTINGS` names real postings the stack lists, one to five, by their
   apply link. The resume is tailored to the first, and its form is the one
   shown up close, so it needs a written question. Only Ashby links were
   tried. Check each with `live.mjs` first (below): postings close.

   It signs up a fresh account, so every run starts clean, and keeps it, and
   turns on Local AI once the resume is saved, for Tailor and the written
   answer. The resume is read by the stack's model either way, and the small
   model's result varies: look at the scene before you keep a recording. The
   applicant is Kevin Tran, a made-up person from the reading set
   (`backend/data/reading_set/12_latex_jakes.pdf`).
   Setup (sign-up, the first onboarding questions) and every model wait are
   recorded but cut from the MP4, so the cut is under two minutes. Each
   caption is also spoken, and holds on screen as long as its line. The
   lines are `LINES` in `demo.mjs`. Output: `hireloop-demo.mp4` (1920x1200),
   `hireloop-demo-poster.jpg`, the raw recordings (`-page.mp4`, `-panel.mp4`,
   `-raw.mp4`), `timeline.json` (cuts, where each line falls, when the side
   panel shows) and one PNG per scene.

   **Sharp frames.** `test/browser/screencast.mjs` records each tab as
   Chrome's own JPEG frames at twice the pixels (deviceScaleFactor 2) and
   joins them with ffmpeg. Playwright's `recordVideo` encodes VP8 at a low
   fixed bitrate, and its text came out soft (Raymond, 2026-12-12). Chrome
   still sends most moving frames at the normal size. Each stretch of one
   frame size becomes its own piece, because ffmpeg loses the timing of a
   clip whose frames change size. After another tab opens, Chrome can draw
   the page only 512 px wide, so `front` resizes a tab each time it comes
   forward, and the recording fails if a long stretch is that narrow.

   **The cursor.** A recorded page has no mouse pointer, so `demo.mjs` draws
   one that follows the real mouse, with a ring on each real click (the user
   asked for it, 2026-12-15). Keep it off the job cards while they scroll:
   each card under it lights up. Scroll with `scrollDown`: one big wheel
   step looks like the page refreshed.

   **The sound.** The lines are mixed to a WAV first and encoded at 48 kHz.
   ffmpeg 9.1 hung while encoding this 24 kHz voice to AAC at 96k.

   **The side panel.** The review lives in Chrome's side panel, which a page
   recording doesn't hold. While the extension works, `demo.mjs` narrows the
   page to 1020 px and records the side panel page (420 px) too, then lays it
   over the right edge (`withPanel`).

   **Auto Apply.** The queue is the real one. The other postings are queued
   through the API, then the Auto Apply button in Your Resume Is Ready starts
   it on screen. The first job's tab is recorded on its own and laid over the
   page while it is in front (`layers`), like the side panel.

   **Nothing is sent.** `demo.mjs` blocks every request that would send data
   to a job site, the resume file too, and prints what it blocked. Ashby then
   shows its own "failed to upload" message; the recorder closes it off
   camera. The file name on the form is what the extension attached.

   **The voice.** `demo-tts.py` speaks "resume" as "résumé" (`SAY_AS`):
   Kokoro reads the plain word as the verb. Captions keep the plain
   spelling.

4. Copy the MP4 and the poster to `frontend/public/demo/`. Keep the MP4
   under about 15 MB: it ships in the repo and in the web image.

## Trying a posting first

`test/browser/live.mjs <posting URL>` fills one real public posting with a
made-up test applicant, prints every field and saves a screenshot
(`RECORD=<file.mp4>` films it, needs ffmpeg). It blocks
the same requests (`ALLOW_UPLOAD=1` lets the resume file through, which
`demo.mjs` never does) and never presses Submit. Run it on your own computer
(hiring-system hosts are usually blocked in a cloud sandbox). On Ashby, use
the posting's `/application` URL.

## Rules

- The postings are real and the applicant is made up. A label says so on
  screen wherever a real posting shows. The owner of the demo sees the video
  before it is merged, because it names real companies.
- Nothing reaches a job site, and the extension never presses Submit. The
  Tracker part shows the jobs In Progress, never Applied.
- Nothing in the video is staged: every result is what the stack and the
  local model produced on that run. Only setup, waits, scrolling to the place
  a scene starts, and the upload message our own blocking causes, are cut. `demo.mjs` fails the step if Tailor, the
  written answer or the queue did not finish.
