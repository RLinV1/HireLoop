# Tailor Resume: one click, changes in place

How Tailor rewrites a resume for a job posting. Code:
`backend/app/routers/tailor.py`, `backend/app/services/tailor.py`,
`backend/app/services/keywords.py`, and the screen at
`frontend/src/app/(seeker)/jobs/[jobId]/tailor/`. The model-facing rules
(token budgets, reply caps) are in `backend/CLAUDE.md`, "Tailor".

## Goal

A user tailors a resume to a job posting in one click and lands in the editor
with the tailored resume already compiled. There are no proposal cards to
accept and no Done step. The editor marks every change Tailor made, and the
user can undo each one until they leave.

A job the user added themselves works the same, read from their own title and
description (`postings.for_resume`). With no description, Tailor has only the
title to go on and says the match is weak. Its page is the Tracker's:
`/jobs/{id}` opens `/applications/{id}`.

**One tailored resume per posting. Running Tailor again replaces it** in
place, with the same id, name and star. A run whose source is the posting's own
tailored resume is refused (422) before any model call, since it would read
the lines it is about to clear.

## The flow

The screen has three steps: Pick a Resume, Choose Keywords, Review Changes.
The run is a loader over Choose Keywords.

1. **Pick a resume** from the shared resume list: a built resume or an upload.
   Never start from a resume tailored to another posting.
2. **The API builds the view** of that resume once (`build_view`). Every later
   step reads it.
3. **Keyword match.** The posting's keywords (`keywords.ensure`) are matched
   against the view (`keywords.match`). The screen shows the share as a ring,
   the matched keywords, and the missing ones to pick.
4. **The user picks missing keywords to add as skills.** An unpicked keyword is
   never written into the resume. A picked skill goes on the tailored resume
   only, never into the bank. Missing keywords show in this order: those the
   whole bank already shows (`in_experiences`, so a pick claims nothing new),
   then Required, then Preferred. There is no Add All and no Select All, and a
   pick never moves the score. A bulk pick would pay users to claim skills they
   do not have. A note says an interviewer can ask about a picked skill.
5. **Tailor Resume.** One request does all of this, with no confirmation:
   - places each picked skill in the resume's skills (group and position);
   - rewrites the bullets the posting cares about, under the truth rule;
   - orders each entry's bullets by rank (Postgres text search);
   - saves the result as the posting's tailored resume, named
     "{name} {company} {title} Resume" (`routers/tailor.py`, `_name`: the
     title loses bracketed parts, and an over-long name cuts the title, never
     "Resume");
   - saves the job to the user's Tracker as `saved` in the same commit (a job
     already queued or applied keeps its stage);
   - answers with the tailored resume's id and the **changes**.

   `/api/tailor` streams the API's `POST .../tailor/stream` as NDJSON phase
   lines (`asking`, `generating`, `done`), which drive a loader. Every check
   before the model call (empty bank, own source) answers as an HTTP status.
   A failure after the stream starts is an `error` line with the same status.
   `POST .../tailor` answers the same run as one JSON body.
6. **The review opens on the tailored resume** in the editor, with a
   Suggestions panel: one row per change, each with Undo, and Undo All. There
   is no Accept, since every change is already saved.

## The view is the working copy

The run starts from the picked resume's view and changes it in memory (wording,
order, skills). **A view is never stored.** It is a pure function of the bank
and a resume's choices (`resume_view.py`). So the run saves its changes as the
tailored resume's choices, with each new wording as a bullet variant, and the
editor builds the same view from them. Every resume feature reads the built
resume view, and a rule about what shows lives in `build_view` only.

## The model's job

One call per run. The prompt holds the posting's job part, its keywords, the
view (entries and bullets with short handles, in the resume's own order and
wording, and only the skills it shows), and the picked skills to place. The
reply:

```json
{
  "rewords": [{"bullet": "b2", "text": "..."}],
  "placements": [{"skill": "Go", "group": "Languages", "after": 2}]
}
```

Rewordings pass the handle check, the truth rule, the numbers check and the
overlap check (`keeps_its_bullet`). **A rewording that loses a number its bullet
shows is dropped** (`lost_numbers`), and the bullet stays as it was: the small
local model turned "cut load time by 40%" into "improved load time". A small
number may be spelled out. **A rewording that changes only case, spacing or
punctuation is no change** (`same_words`), so it is skipped, not marked.

## Tailor with my Claude

When Settings > AI Models says **My Claude** (`ai_preferences.writer =
'claude'`), the run is written by the user's own Claude over the MCP server
(`claude-mcp.md`) instead of the stack's model. The code is in
`backend/app/services/tailor_run.py`, shared with the local run:

1. The press runs every check and reads the same view, ranks and prompt
   (`prepare`). Instead of calling a model, it saves a `tailor_requests` row
   with the prompt and the handle map, and the stream sends one line,
   `{"type": "waiting", "request_id"}`.
2. The Tailor screen shows "Waiting for your Claude" with what to ask Claude,
   and polls `GET .../tailor/requests/{id}` every 3 seconds. Stop Waiting
   closes the dialog; the run stays for Claude.
3. Claude calls `get_pending_tailoring` (the instructions and the prompt text)
   and `save_tailored_resume` with the same JSON as the local model's reply.
4. `finish_claude` runs `prepare` again and refuses (409, the row marked
   `failed`) if the resume's handles changed since the press, so a handle
   never lands on another bullet. Otherwise `save` applies the reading under
   the truth rule, exactly as a local run, and keeps the `TailorRunResult` on
   the row. The screen then opens the review as usual.

On the live site (`HIRELOOP_HOSTED`) every run goes this way, and the keywords
come from the skill catalog with no model. Elsewhere keyword extraction still uses the local model (it is cached on the posting
before the run is handed over). A run waits 24 hours; ten may wait at once.

## Skill placement

The prompt numbers each shown skill once, by group. For each picked skill the
model answers a **group** (existing, or a new name) and **after**: the number
of the skill it goes after, or 0 for first in its group. Code checks each
placement alone, so one bad line loses nothing else:

| The placement | Code does |
|---|---|
| `after` is a skill in the same group | Insert after it |
| Two placements share one `after` | Both go there, in reply order |
| `after` is out of range, or names a skill in another group | End of its group |
| A near name of one group ("Programming Languages" for "Languages") | That group. Two matching groups count as no match |
| A new group name | Keep it if it is short, is not an existing group in other case, holds no identity placeholder, and at most two new groups were made. Otherwise "Other" |
| A picked skill with no placement, or a changed name | End of "Other" |

**The group wins over the number**: a skill under the wrong label looks wrong,
while one place off in its line does not. Code then walks the existing skills
in order, inserts the new ones, and renumbers every position from 0. The
model's numbers never become positions.

## The truth rule

A wording may hold a number or tool only if its original bullet or what the
user has already said holds it (`tailor.known`): the view's skills, **the
picked skills** (picking one says the user has it), and **the posting's
keywords the resume already shows anywhere**, coursework included. Each
missing keyword has one way in: the user's pick. The prompt says the same: until 2026-12-24
it also told the model it could add a tool the job needs, and those rewordings
were then thrown away. The model's text is checked
once, when the run saves it. No text comes from the browser.

## A picked skill belongs to the tailored resume

A resume shows a skill through a choice row (`built_resume_skills`) that
points at a `bank_skills` row. So a picked skill needs a row, and that row is
**resume-local**:

- `bank_skills.built_resume_id` (nullable, `ON DELETE CASCADE`). A skill has at
  most one owner: an upload (`resume_id`), a built resume (`built_resume_id`),
  or neither. A CHECK allows only one.
- `load_bank` **leaves resume-local skills out by default**, so Experiences,
  Generate, Scout, the recommender, the embedding and essay answers never see
  them. Only the tailored resume's own view loads them
  (`load_bank(..., local_to=)`). Without that single default, every reader of
  "every skill" would need its own filter, and one would miss it.
- The skill name index includes the column, so "Go" on one tailored resume does
  not clash with "Go" in the bank.
- **A failed run saves nothing.** Skills, variants and choices go in one commit
  after the model answers. A model failure answers 503 with a message from
  `services/ai_messages.py`.

## Marking and reverting changes

The run's response lists each change with what it replaced, by id:

```json
{
  "resume": {"id": "...", "name": "..."},
  "edits": [
    {"kind": "reword", "bullet_id": "...", "text": "...", "before": "...", "before_variant_id": null},
    {"kind": "order", "entry_id": "...", "label": "...", "bullet_ids": ["..."], "before_ids": ["..."]},
    {"kind": "skill", "skill_id": "...", "label": "Go", "group": "Languages"}
  ]
}
```

| Change | Revert | Through |
|---|---|---|
| New wording | Show the `before` wording | The choices PATCH: `variant_id` = `before_variant_id` (null: the bank's wording) |
| New bullet order | Restore `before_ids` order | The choices PATCH: the entry's positions |
| Picked skill | Take it off | The choices PATCH: `shown` false |

- **The record lives in the browser's `sessionStorage`**, per tab. It is never
  in the database and never in an API process's memory, since the API may run
  as several instances that restart. A new tab starts with no suggestions, and
  the page says so.
- **The resume never depends on the record.** The run saves the tailored resume
  before the editor opens, so the editor, the PDF and Fit to One Page work on
  it as on any built resume. The record only tints and undoes.
- **Undo or editing a changed line drops that change** from the record. The
  user's own edits are not marked.
- **Undo reverts through the choices PATCH** and drops the change at the
  click, not after the compile. A reworded line's old words are drawn over the
  page until the PDF lands. Undo All is one PATCH.

## The review screen

- **Only Tailor's page reviews.** The editor takes the Suggestions panel as a
  prop. Without it (`/resumes/[id]`), it shows no marks.
- **A rail of icons** down the page's right edge opens Suggestions, Sections,
  Format and Original beside the page. Below the `4xl` width the title row's
  icons open them as a sheet.
- **Suggestions are grouped by resume entry**, top to bottom as on the page,
  with Skills where its lines sit. Each change has its type badge, an Undo, and
  a card. A rewording shows Was over Now. The panel has a type filter and a menu
  with Show or Hide Marks on the Page and Undo All Suggestions.
- **Added and removed bullets** are drawn by the panel but the run does not
  make them yet. A run that does needs a `TailorEdit` kind, a `changesOf`
  mapping and a revert in `revertOf`.
- **Finish** opens "Your Resume Is Ready": the status ("Saved to your
  Tracker"), then Download PDF, then the employer's application in a new tab
  and "Did You Apply?" on this resume. Finish saves nothing, because every
  change is saved as it is made.
- **Back** opens Choose Keywords again on the run's source, to run again.

## Other rules

- One run is one `TAILOR` use against the daily cap (`AI_TAILOR_CAP`), counted
  after the model answers. The check is currently commented out in
  `routers/tailor.py`, so the cap is not enforced.
- The source resume never changes. A run writes only the posting's tailored
  resume, its local skills and the new wordings' variants.
- Tailor's one-time read of an upload that owns nothing uses the parser, and
  reads the entries the upload owns afterward (`tailor.upload_source`). It must
  never re-import on each run.
