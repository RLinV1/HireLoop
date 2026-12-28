# The demo film

An 80 second animated film of HireLoop: find a job, tailor a resume, fill the
application, press Submit yourself, track it. It is 1920x1080 at 60 frames a
second, with music and on-screen text and no voice. The code is in
`extension/test/browser/film/`.

The "See HireLoop work" page at `/demo` plays it
(`frontend/src/app/(landing)/demo-video.tsx`, linked as **Demo** in the
header), muted and looping. Raymond chose it over the recorded tour
(`demo-video.md`) on 2026-12-23. The page uses the web copy in
`frontend/public/demo/`: the same picture size at 30 frames a second, under 15
MB, because it ships in the repo and in the web image. The app serves both
files itself; nothing loads from another host. The full film (about 63 MB) is
not in the repo.

## What is real and what is made up

Real: every product screen is the web app's own build and the unpacked
extension, photographed in Chromium. The extension opens the queue, fills the
forms and writes the side panel's review itself. The resume pages, the
keyword match, the checks on Tailor's changes and the ATS scores (68 and 89)
come from the backend's own code.

Made up, in `story.json`: the applicant (Maya Okafor, an `example.com`
address and a 555 phone number), the companies, the postings, the match
percentages, and the wordings a model would write (three reworded bullets and
one drafted answer). No model runs. `api.py` serves them from memory in place
of the API and the database.

The application form (`apply.html`) is made up too. Its Submit button only
shows a thank-you on the page. The script presses it where the film shows the
**You** pointer; the extension never does.

The film moves the pictures: it zooms, tilts, lifts a line off the page and
shows fields filling one by one. It never changes what a screen says. The end
card says the data is made up. Keep that line.

## Render it on GitHub

Push a branch that changes `extension/test/browser/film/`, or start the **Demo film**
workflow by hand (`.github/workflows/demo-film.yml`). It films the screens, saves stills of
every scene, renders the scenes side by side and leaves `hireloop-film.mp4` (the web copy)
and `hireloop-film-poster.jpg` as the run's `film-web` artifact. Look at them, then copy both
to `frontend/public/demo/`. Film again when the logo or a filmed screen changes. It needs
nothing from your computer.

## Render it on your computer

You need Chromium (`CHROME_PATH`), `ffmpeg` and `ffprobe` on PATH, Node, `uv`,
and about 3 GB of free memory. It needs no Docker, no database and no key.

1. Build the web app against the stand-in API. In `frontend/.env.local`:

   ```
   API_URL=http://127.0.0.1:18990
   NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:18990
   NEXT_PUBLIC_SUPABASE_ANON_KEY=stand-in
   NEXT_PUBLIC_SITE_URL=http://localhost:18991
   UPDATE_CHECK=off
   ```

   Use a separate checkout, so your own `.env.local` and build stay as they
   are. Then, from `frontend/`: `npm ci`, `npm run build`,
   `npx next start -p 18991`.

2. Start the stand-in API, from `backend/`:

   ```bash
   uv sync
   uv run python scripts/fetch_tectonic.py
   uv run python ../extension/test/browser/film/api.py
   ```

   `api.py --check` tests the story against the backend's rules: all three
   changes are kept, the resume is one page, and the ATS score goes up.

3. From `extension/`, after `npm ci`:

   ```bash
   npm run film:capture -- film-out/shots
   npm run film:render -- --shots=film-out/shots --out=film-out
   npm run film:finish -- film-out
   ```

   Capture turns off **Answer Written Questions Automatically**, so the film can show the
   button being pressed. It takes about 3 minutes and render about 12. The render saves every
   two seconds of film as a part, so `--resume` carries on after a stop. Run
   one render at a time: it uses about 3 GB of memory. You can stop both
   servers after the capture. Output: `hireloop-film.mp4`, the web copy
   `hireloop-film-web.mp4` and `hireloop-film-poster.jpg`. `film:finish` fails
   if the film has the wrong size, frame rate or number of frames, or if the
   web copy is over 15 MB.

4. Copy `hireloop-film-web.mp4` to `frontend/public/demo/hireloop-film.mp4`,
   and the poster next to it.

To change one part: `film:render -- --stills=16.5,45.2` saves single frames,
and `--scenes=apply` renders one scene again (without `--resume`, which skips
finished parts). Scene times, the fill rhythm and
the sound cues are in `cues.mjs`, which the picture and the music share. If the
scores change, change the two numbers in `film.js` as well.

## What we learned

- **A raw `Page.captureScreenshot` ignores Playwright's `deviceScaleFactor`.**
  The page is drawn at twice the size and comes out at 1920x1080. A 4K render
  needs Chromium started with `--force-device-scale-factor=2`. It took about 4
  GB of memory and Raymond chose 1080p instead (2026-12-23).
- **Chrome draws a tilted 3D layer at its layout size and then stretches it.**
  Text came out soft even with large screenshots. `look` in `film.js` sets CSS
  `zoom` on the layer to match the camera, so it is drawn at full detail.
- **Large pictures are what makes a render slow.** With under 1 GB of free
  memory, one still took up to 50 s. `LEAN` in `capture.mjs`
  takes each screen only as large as its closest shot needs; close-ups are
  separate crops at 6 or 8 times.
- **`bringToFront` shrinks a headless page by 22 px.** The form's two
  close-ups were 11 px off. `capture.mjs` sets the size again, and `shot`
  fails if a page is not at its own width.
- Flat pieces at the same depth in a `preserve-3d` scene cut into each other.
  Use the flat `sheet` layer, or give each piece its own depth.

- **Few swells.** The first sound had 16 whooshes and 6 long noise risers,
  which Raymond found too many (2026-12-26). Only two short swells are left,
  before the drops at 6.5 and 26.5 seconds. A new sound needs no new render:
  run `music.mjs` and swap the audio track with `ffmpeg -c:v copy`.

## Licenses

- Music and sound effects: made by `music.mjs`, a small synthesizer in this
  repo. No samples and no recordings, so nothing to credit.
- Inter and Geist Mono: SIL Open Font License 1.1. The capture copies the
  files the web app already serves.
- Resume page: Latin Modern, GUST Font License, as the app already uses it.
- Logo and product screens: this repo (MIT).
