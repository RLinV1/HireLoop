# The landing page's demo video

The home page's "See HireLoop work" section (`src/app/(landing)/demo-video.tsx`)
plays `public/demo/hireloop-demo.mp4` with `public/demo/hireloop-demo-poster.jpg`
as its poster. Both are files the app serves itself; nothing loads from
another host.

## Record it again

1. Start the whole stack with the local model and pull it once:

   ```bash
   docker compose -f selfhost/docker-compose.yml --profile local-llm up -d --build --wait
   docker compose -f selfhost/docker-compose.yml exec ollama ollama pull qwen3.5:4b
   ```

   Let the `jobs` service finish a round first, so the Jobs page has postings
   with descriptions. Stop it while recording
   (`docker compose -f selfhost/docker-compose.yml stop jobs`): its keyword
   reading shares the one local model and slows Tailor and the cover letter.

2. Record (from `extension/`, with ffmpeg on PATH for the MP4):

   ```bash
   CHROME_PATH=/path/to/chromium npm run demo -- ../demo-out
   ```

   It signs up a fresh account, so every run starts clean, and keeps it.
   Output: `hireloop-demo.webm` (the raw recording), `hireloop-demo.mp4`
   (1280 px wide, the model's waits played 12 times as fast, each marked on
   screen as sped up), `hireloop-demo-poster.jpg` and one PNG per step.

3. Copy the MP4 and the poster to `frontend/public/demo/`. Keep the MP4
   under about 15 MB: it ships in the repo and in the web image.

## Rules

- The video shows only mock application pages (the extension's test
  fixtures, served on the recording machine) and says so on screen. Never
  record the extension on a real hiring system's page for this.
- The extension never presses Submit or Create Account in the recording;
  `demo.mjs` fails a step if a fixture saw a submit.
- Nothing in the video is staged: every result is what the stack and the
  local model produced on that run.
