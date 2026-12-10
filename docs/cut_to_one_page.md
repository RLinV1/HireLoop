# Fit to One Page

How the editor cuts a resume down to one page. Code:
`backend/app/services/fit_page.py`, run by `built_resumes.fit_to_one_page`
(`POST .../fit`) and, for the editor, `fit_page.next_cuts`
(`POST .../fit/plan`). Read `backend/CLAUDE.md` (Fit to One Page) and
`tailor_resume.md` first.

## What it does

Every resume follows the same section order, stages, floors and schedules, and
is cut until it is one page. Only the order inside a section differs:

- **A resume with a job posting** (every tailored resume) is cut by **rank**:
  what the posting cares about least goes first.
- **A resume with no job posting** is cut by **position**: the bottom entry and
  the last bullet go first.

Rules that never change:

- A cut hides an item on this resume only. It never deletes it from the bank.
- There is no model call and no embedding. Fit is free and spends no AI use.
- Fit always ends at one page. At the very worst only the header is left, and
  it fits.

## The loop: predict each cut, render to confirm

A render takes 0.3 to 0.8 s, so Fit does not render after each cut. It checks
every cut by subtraction and renders at the start and end of a cycle:

1. **Render.** If the resume is one page, stop.
2. **Measure** every item from this render's boxes.
3. **Cut by prediction.** Take the next cut, subtract its height from the
   predicted height, and repeat until the prediction fits or no cut is left.
   Nothing renders or saves in this step.
4. **Render to confirm** from the view with every cut so far applied in
   memory. If it is one page, stop. If not, this render starts the next cycle.
5. **Save** every cut of every cycle together, once, after the loop.

Each cycle measures from its own first render, so a prediction's error never
carries over. Most runs take one cycle. **Every cycle cuts at least one item**,
or a prediction that is wrong by a line would loop forever.

**One read, one write.** The loop reads the database once (the view, the
posting if any, the header identity) and writes once, in one transaction
through `fit_changes` and `update_choices`. If a render fails twice (503), Fit
writes nothing and the resume is as it was.

### Measuring from the boxes

The render gives a box for every bullet, skill and entry field, with its page
and position (`Rendered.boxes`, PDF points, `y` down).

- **An item's height** is the distance from its top to the top of the next item
  on the same page, so it includes the space after it. Counting lines inside
  boxes runs short, because headings and the gaps between entries have no box.
  Never guess it from the box: tall characters push lines apart. The last item
  in an entry, a section or a page uses its extent plus the usual space for its
  kind.
- **An entry's height** runs from its first field's top to the next entry's
  top. **A section heading's height** is the gap above its first entry, less
  the usual entry space. A cut that empties a section removes its heading.
- **The predicted height** is the sum of every item's height, each heading's,
  and the header's. It ignores the empty space at the foot of page 1 that a
  block moved to page 2 leaves, since once the resume fits nothing moves.
- **What the glue can give.** TeX squeezes the space between list items
  (about 2 pt a bullet in Jake's) rather than break the last page. The render
  records `\pagetotal` and `\pageshrink` at each marker (`Rendered.shrinks`).
  The page fits while the predicted height, less the remaining glue, is at most
  the text height. Without this, Fit cut 2 to 4 bullets the page had room for.
- **The text height** comes from the render (`MARKS` writes `\textheight` and
  the top of the text area to `resume.pos`). Nothing is hard-coded, and
  `jakes.tex` stays byte for byte.
- **A skill line's width** is read from each skill's box and a `\wipoint` at
  the line's start (`Rendered.points`). A wrapped line is trimmed by dropping
  skills until the label, widths and spaces fit on one line.

A cut never changes how another line wraps, because the text width is fixed.
That is what makes subtraction safe. It also means the prediction assumes a
**one-column layout** with skills printed one line per group. A template with
columns needs its own prediction.

## Scores read this resume only

Ranks, levels and positions come from this resume's view (`build_view`): the
wording, entries and skills it shows, and its own posting. Nothing reads
another resume or the bank's wording when this resume shows other words. A
tailored resume is ranked on the bullets Tailor wrote. Scores are computed once
before the first cut and never change.

## The section order

Bullets are cut one section at a time, least needed first:
**Awards, Certifications, Leadership, Projects, Experience**. Whole entries go
in the same order without Awards and Certifications.

The user's own custom sections (`custom_sections.md`) go before all of these,
the one printed lowest first (`fit_page._custom_first`). A Lines section's
lines are bullets, so it goes down to one line, then whole.

Awards, Certifications, Education and Skills go by schedules instead (below).

In each stage a section gives way to that stage's limit before the next section
loses anything. Leadership matters less than Projects, and Projects less than
Experience. This deliberately reverses an older rule that every section gave a
little first. Coursework has no rule of its own: it stays with its Education
entry.

## The order inside a section

### With a job posting: by rank

- **Bullets.** Each shown bullet's view text is scored with Postgres `ts_rank`
  against `tailor.posting_text` (the title, keywords and job sections of the
  description). The texts go as query parameters, and the ranking reads no
  table. The lowest score goes first. `tailor.rank_shown` ranks the view's
  wording, not the bank's, since Fit runs after Tailor has rewritten bullets.
- **Entries.** Whole entries go only in stage 3, when each is down to one
  bullet. An entry's score is the rank of its best remaining bullet. An entry
  with no bullets scores 0. The lowest scores go first. Ties: bottom entry
  first.
- **Skills** are checked by the whole-word rule (`keywords._shows`, with
  `services/skill_catalog.py` spellings), never `ts_rank`, because text search
  turns "C++" and "C#" into "c". Level 2: the skill is in the posting's job
  sections. Level 1: it is in one of the resume's shown bullets. Level 0:
  neither. Lower levels go first. Within a level, the skill at the end of its
  group goes first. A whole skill line goes by the lowest total level.
- A posting with an empty description (`tailor.weak_match`) uses position order.

### With no posting: by position

Bullets: an entry's last bullet first, the bottom entry before the top. Entries:
the bottom first. Skills: the last of a wrapped line first, then the bottom line.

## The stages

Each stage starts only when the one before has nothing left to cut.

1. **Bullets down to two** per entry, section by section, lowest-ranked first.
2. **Bullets down to one** per entry.
3. **Whole entries**: Leadership, Projects, Experience, down to Experience's one
   entry.
4. **The last resort**: the floors give way (below).

A resume a few lines over loses a few bullets and keeps every entry.

### The schedules

The percentages count the Leadership, Projects and Experience entries (and
custom entries) at the start. "Cut" counts those hidden so far, which happens
only in stage 3. Awards, Certifications and Education are not counted, so a
schedule cannot open its own next cut. Once a percentage is reached its cuts
come before the next entry, left to right:

| Entries cut | Skills | Awards and Certifications | Education |
|---|---|---|---|
| 10% | Trim wrapped skill lines | Delete both sections | Delete wrapped bullets |
| 50% | Delete one skill line | | |
| 75% | Delete one more skill line | | |
| 80% | | | Delete one Education entry |
| 85% | Delete one more skill line | | |
| 90% | | | Delete one more Education entry |
| 95% | Delete one more skill line | | |

- A skill cut from a one-line group saves no line, so it is never made.
- An Education bullet that runs onto two or more lines is deleted whole.
- Education's bullets are not cut in stages 1 and 2.
- **When stage 3 runs out first.** A small resume can reach Experience's last
  entry before a percentage opens. Then the next scheduled cut opens anyway, one
  at a time. A schedule never waits on an entry that cannot go.

## No entry is left empty

Fit never leaves an entry it emptied. The cut that would take an entry's last
bullet takes the whole entry instead (`take_bullet` in `plan`). Where a floor
keeps the entry (the last school), that bullet stays. An entry with no bullets
to start with was not emptied by Fit and stays.

## Floors

Through stages 1 to 3: Experience keeps one entry (the top-scored, or the top
one with no posting); Skills keeps one line; Education keeps one entry. Leadership
and Projects can go empty, with their headings.

**Stage 4** removes the floors one at a time, in this order: Skills (the whole
section), Projects, Experience's last entry, Education's last school. Before it,
the schedules run to their floors. On a real resume Fit stops long before.

## The code

- `services/fit_page.py` is pure (no database, no render): `plan` (every cut as
  steps), `Page` (one render measured), `apply_cuts`, `skill_levels`, and `fit`.
- **The editor fits cycle by cycle.** `POST .../fit/plan` runs
  `fit_page.next_cuts`, one cycle of `fit` with the renders left to the editor.
  It plans from the copy and PDF the fit began with and measures the PDF after
  the steps so far. The editor renders and saves each cycle's cuts as an ordinary
  hide, and the whole fit is one Undo step. `POST .../fit` stays for an editor
  whose API sends no measure.
- `fit_scores` returns `None` (position order) with no posting, one no longer
  listed, or one with no description. It reads cached keywords and spends no AI.
- `Cut.kind` is `bullet`, `entry` or `skill`. The response's `undo` holds skills
  too, so Cut From Resume can put back everything Fit cut. Fit cuts skills by
  id, so on a resume that printed two copies of one name it can cut both; the
  list shows the name once.
- Tests: `tests/test_fit_page.py` (the plan, the check, and real renders: one
  page in at most three renders, at most one cut too many) and
  `tests/test_resume_editor.py`.

## Known limits

- A prediction can be off by about a line. A second cycle catches an optimistic
  one. A put-back render could win back one over-cut item, but measure first.
- An edit in another tab during a fit lands on the newer resume, which Fit did
  not measure. The editor waits for Fit's answer, so this needs a second tab.
- Skills with no posting use position order. They could use levels 1 and 0
  before position.
