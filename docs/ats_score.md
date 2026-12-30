# The ATS score

How well one resume reads to a hiring system's resume screen for one job
posting: a number from 0 to 100, the checks behind it, the posting's
keywords (found or missing) and what to fix. It runs on the user's own
server. The number comes from rules; the model can only add advice.

## Where it shows

- **Job posting page** (`/jobs/[jobId]`), under Key Requirements: pick a
  resume (the primary one by default), Check ATS Score, then Get AI
  Suggestions.
- **Resume editor** (`/resumes/[resumeId]`) and **uploaded resume page**
  (`/resumes/uploaded/[id]`), in a card under the resume: a tailored resume
  is scored against its own posting, any other against a posting the user
  pastes.
- **Extension panel**: the resume the form gets (tailored, else
  starred, or the one switched to in the panel), against the saved posting
  the page belongs to, else the page's own text (`extension-resume.md`).

The web app calls `POST /applicants/{id}/ats-score`
(`backend/app/routers/ats_score.py`, whose docstring is the API reference);
the extension calls `POST /autofill/ats-score`, which runs the same code.

## The rules (`backend/app/services/ats_score.py`)

Pure functions; the same resume and posting always get the same score.

| Check | Points | What it reads |
|---|---|---|
| Keyword Match | 45 | The posting's keywords the resume shows, as a whole word or another spelling the skills catalog knows ("ReactJS" shows "React"), by the shared matcher below. Required keywords count twice. In a list joined by "or" any one is enough. |
| Job Title | 10 | The posting title's words without level words ("Senior", "II", "Intern", seasons). The whole phrase earns all 10; single words earn up to 7. "Engineering" and "engineer", "back-end" and "backend" are the same; a place or class year after the title is left out. |
| Sections and Contact | 20 | Email 4, phone 2, Experience 6 (Projects alone earn 3), Education 4, Skills 4. An upload's headings are read from its text, a built resume's from its sections. Headings such as "Research Experience", "Internships" and "Education & Honors" count. A phone may be from any country. Digits inside an email address or a link never count as a phone. |
| Readable by a Hiring System | 15 | Readable text (150+ words), a usual length (250 to 1,000 words), no broken characters, dates an upload states. |
| Measurable Results | 10 | The share of bullets with a measure; 40% earns all 10. "five engineers" and "doubled" are measures; a version ("Python 3"), a name ("S3") and a year are not. A wrapped bullet is read whole. |

A check that cannot apply (a posting with no keywords found) is left out, and
the score is taken over the rest. A file with almost no readable text scores
10 at most and says why first.

**Keywords** are the posting's cached model reading when it has one (the
same cache Tailor's keyword match uses, `services/keywords.py`). Otherwise
`posting_keywords` finds the skills catalog's names (`backend/data/skills.txt`)
in the posting's job part (the company's own name is no skill: "Acme Robotics" is no Robotics). A line, or the heading it sits under, that says
preferred, a plus or nice to have makes a keyword preferred. Skills that are
also everyday words ("Make", "Go", "Solid", "Spring 2027") count only in the
catalog's own case and not as a line's first word; "CV" never counts.

**One matcher.** `skill_catalog.shows` decides whether text names a skill, for
the score, Tailor's keyword match, missing skills and Fit to One Page. Never
write a second one: Tailor once called React missing on a resume that said
ReactJS while the score found it, and both read C++ as C. `means_skill` holds
the traps: `R&D`, `S&C`, `TS/SCI`, "go to market", "the rest", "less than",
"Spring/Summer 2027". A word that is also English counts in the catalog's own
case, or alone in a list ("python, go, rust"). Postings are read more strictly
(`_counts`): lowercase "documentation" and "monitoring" are duties, not skills.

**Either one.** `alternatives` reads "Python, Java, or C++" as one ask. With one
of them on the resume, the others are not listed as missing. With none, the
group weighs as one keyword. A skill also asked for alone is never in a group.

**Suggestions** come from the checks that fell short, most urgent first. A
missing skill is always "if you have used it": the score never tells anyone
to claim what they lack.

## Across saved jobs

The Experiences page lists the skills that two or more saved jobs ask for and
the experience bank does not show (`services/missing_skills.py`,
`GET /applicants/{id}/bank/missing-skills`). It uses the same matching
(`shows`) and only current cached keywords (`keywords.cached`): it never calls
a model and never falls back to `posting_keywords`. A saved job with no
current cache is reported as not read, never as "not asked for". Only names
in the skills catalog are listed, without degrees and spoken languages.

## The model pass (`refine`)

Get AI Suggestions sends `refine: true`. The small model chain
(`get_small_llm`, Ollama by default) then reads the posting's keywords if it
has none cached (cached on a listed posting, or on the user's own application for a job they added, so every later score uses them)
and writes up to 5 suggestions (`services/ats_refine.py`). Identity fields
are removed before the model sees the resume, and the posting is fenced as
data. It costs one Tailor use. When it cannot run (no uses left, no model, a
bad reply) the answer is still 200 with the rules' report and `refine_note`
saying why.

## Picking a local model

`uv run python -m app.scripts.ats_eval --models qwen3.5:4b,qwen3.5:9b,gemma4:12b`
runs the model pass on resume fixtures against real postings from
`backend/data/feed.json` and prints, per model: valid JSON rate, grounded
keywords (ones the posting really says), agreement with the rules' keywords,
invented-claim suggestions, and the median seconds per call. It writes
nothing to the database. Run it on the machine that will host Ollama.

Until it has been run on real hardware, the stack's default stays
`qwen3.5:4b` (runs on 8 GB), with `qwen3.5:9b` for 16 GB or more
(`scout/CLAUDE.md`, "Which model, where").

## Still open

- No real-model results yet: the cloud sandbox this was built in cannot
  download Ollama models. Run `ats_eval` on a real machine and record the
  pick here.
- Years-of-experience and degree requirements (`services/requirements.py`)
  are not checked yet.
