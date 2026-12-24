# Fresh start round (2026-12-24)

Raymond cleared the local data and used HireLoop as a new user. This change
fixes what that found; `openspec/changes/archive/*fresh-start-round` lists it.

## Decisions

- **Job Preferences lists sources, not hiring systems** (Raymond). The Jobs
  page keeps the Job Site filter as well, since he still finds it useful.
- **Presence penalty 1.5 with temperature 0.2.** Measured on 15 real internship
  postings with `qwen3.5:2b`: 0 cut off and 0 too short, against 1 and 3 at a
  penalty of 0, and 0 and 6 at the model's own 1.0/1.5. Flagged claims did not
  fall (53, 47, 43), so the claims notice still matters.
- **An uploaded resume has no target job.** The column links to the Jobs page,
  where tailoring makes one.

- **A link behind a word is read from the file.** A PDF or Word resume that
  prints "LinkedIn" as a link gave no address (`services/header_links.py`).
  Only links in the top 30% of a PDF's first page, or above a Word file's
  first heading, count as the user's own.
- **Enter in a location box keeps the words typed.** With the first suggestion
  active, "Texas" became "Texas City, TX".

## Checked

Onboarding on two new accounts, one resume with links behind words and one
with typed addresses: LinkedIn, GitHub, location, phone and contact email
filled on both. A resume uploaded before this change keeps its old text;
upload it again to read its links.

## Open

- Raymond sees pages shake while idle, with and without the extension. Eight
  signed-in pages drawn by the laptop's own AMD graphics at 150% scale showed
  no change over 4/255 between frames, no layout shift and no DOM change
  (the front page's demo moves by design). Other
  sites do not shake for him. Set aside at his request; an Incognito window
  would show whether a Chrome extension moves the page.
- Onboarding answers are lost on a reload.
