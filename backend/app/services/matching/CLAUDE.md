# Job matching

How a listed job is scored against one user's experience bank. Loaded on top
of `../../../CLAUDE.md` and the repo root's. Read it before changing this
folder, `queries/jobs/recommendations.py` or the columns they read.
`AGENTS.md` beside this file holds the scoring invariants.

## Design

The pipeline: all listed jobs inside the Jobs page's two-week window
(`in_window()`, `queries/jobs/filters.py`), then the Jobs page's hard
filters, then at most
`CANDIDATES` (500) candidates, then a score per candidate, then a ranked list.
It must work for any field, not only software, so nothing here may assume what
a software job is. There is no hand-written skill vocabulary. Skills come from
the user's own bank.

| Part | How | Code |
|---|---|---|
| Semantic similarity | Posting and bank embeddings compared in Postgres (`1 - (job.embedding <=> bank.embedding)`) | `queries/jobs/recommendations.py` |
| Skill overlap | Each distinct bank skill searched alone in the posting (`fts @@ plainto_tsquery(skill)`); the fraction found | `recommendations.py`, `scoring.py` |
| Title fit | Word overlap of the job title with the bank's Experience titles and first field of study | `scoring.title_fit` |
| Eligibility | Years-of-experience check, an additive part (1.0 / 0.5 / 0.0), never a gate | `scoring.eligibility` |
| Freshness | `max(0.85, 1 - 0.15 * days_old / 300)`; future dates count as today | `scoring.freshness` |

No "missing skill" caveats exist. They would need each job's own skill list
from a taxonomy covering every field. If other fields are added, leave soft
skills out and treat required licenses as eligibility, not skills.

## Scoring (`scoring.py`)

Pure functions, no database. Weights: semantic 0.45, skill 0.25, title 0.15,
eligibility 0.15. With no embedding, the semantic weight is shared across the
other three. `raw = max(0, weighted_sum * freshness)`, then `curved = raw **
0.6` (`CURVE_POWER`), then `round(curved * 100)` clamped to 0-100. The floor
at 0 keeps a negative cosine similarity from producing `nan`. Component points
are scaled by `curved / weighted_sum`, so they still sum to the score.
`compute_breakdown()` returns each part's weight and points as
`score_breakdown`. Equal scores sort by the unrounded score, then job id. The
curve is monotonic, so ranking is unchanged by it.

`recommendations.py` caps the skill denominator at `SKILL_CEILING` (12), so a
posting with 30 required skills does not punish a user who matches 10.

`min_match` (0-100, default 0) drops jobs scored below it. Auto apply asks for
a fixed minimum in `app/auto_apply/pipeline.py` (`MIN_MATCH`); retune it when
the weights or the curve change.

## Highlights (`highlights.py`)

Picks up to 3 reasons from a priority list: the skills the posting mentions
(only matched ones), title alignment, strong semantic fit, then years mismatch
and start-term mismatch (negative). Positives sort first. A negative is never
cut by the cap. Each highlight has a short `text` for a card's match rail and a
full `detail` sentence for its tooltip. A job no rule speaks for gets caveats
so a weak score never shows without reasons: "No skills in common" and "Unlike
your past roles" (title fit 0.3 or less and the bank has titles or a field of
study).

## What the recommender reads from the bank (`bank_input.py`)

Pure functions over a loaded `services.bank.Bank`.

- **`bank_text()` is the embedding input**: skills, then each Experience and
  Projects entry's section, title and organization with its original bullets,
  newest first. Education and other sections stay out. Never a bullet variant,
  link, location, grade or date. It passes through `scout`'s identity removal
  with the profile's identity fields (`identity=` is required, so a caller
  cannot skip loading the profile) and is cut to 6,000 characters, oldest
  entries first. One embedding per bank.
- **Years of experience** sum Experience entries only, both end months
  included. Present counts up to this month. An entry with no start month adds
  nothing. This sum does not merge overlaps yet (`scoring.experience_years`
  does, but reads a parsed resume).
- **Expected graduation** is the latest end month on any Education entry. It
  reaches `eligibility()`, which does not compare it yet.

## Embeddings (`embeddings.py`)

- **One model per database.** Vectors from two models cannot be compared, even
  at equal dimensions. The default is Ollama's `qwen3-embedding:4b` cut to
  `dto.EMBEDDING_DIMENSIONS` (768). A longer vector is cut to its first 768
  values and scaled to length 1 (`_shortened`; Qwen3's training makes this
  safe). Non-finite or wrong-size responses are rejected.
- **Providers**, picked by `EMBEDDING_PROVIDER`: `none` (default) embeds
  nothing and sends nothing, `embed()` returns `None`. `ollama` calls Ollama's
  `/api/embed` at `OLLAMA_EMBEDDING_URL` with `OLLAMA_EMBEDDING_MODEL` (run
  `ollama pull qwen3-embedding:4b`; the compose stack's `ollama` service
  starts Ollama). `gemini` calls Gemini's REST `batchEmbedContents` with
  `GEMINI_API_KEY` in a header. Every writer to one database must use the same
  provider and model.
- **Changing the model or size changes the database.** A new size needs a
  migration that alters both `embedding` columns (`USING NULL`). A new model at
  the same size needs both columns cleared; there is no provenance column. A
  wrong size fails loudly. A new model beside old vectors fails silently: the
  scores are wrong and nothing errors. After either, the import re-embeds every
  job and a migration sets every `experience_banks.embedding` to NULL so the
  bank job re-embeds each bank.
- **A bank is embedded as a query** (`embed(..., query=True)`): Ollama gets
  `OLLAMA_EMBEDDING_QUERY_PREFIX` before the text. A posting never gets it.
  Every bank path must pass it.
- **`embed()` takes at most `BATCH_SIZE` (100) texts and never raises on a
  provider failure.** No key, a refusal, an unreachable provider or a bad reply
  returns `None`. The caller stores nothing and tries again later, and a job or
  bank with no vector scores neutral on meaning. An upload or import must never
  fail because the provider is down.
- **Only the bank text and public postings are sent**, never identity data.
  `bank_input.bank_text()` is that boundary.
- **A posting is embedded from its title and the sections that say what the job
  is** (`job_text`): Overview, Responsibilities, Requirements, Preferred
  Qualifications. Pay and Details are stored but not embedded. Benefits, How to
  Apply and About the Company are for the posting's page: `job_part`, which the
  keywords and Tailor also read, never includes them. A posting with only an
  intro reads the intro. One with none of those headings is embedded whole. The
  headings are part of the feed's contract with the scraper
  (`../../../../scraper/docs/sections.md`): rename them on one side only and
  every posting quietly embeds its whole description.
- **Texts are cut to 6,000 characters.** Raising it changes every vector.

## When things are embedded

- **Jobs: after the import commits**, for that run's new or changed postings
  only, never inside a user's request. A dry run never calls the provider. A
  changed job's embedding is cleared in the upsert. Batches of 100 commit on
  their own; if the provider goes down, the next run picks up the rest.
- **Banks: by the bank job** (`app/scripts/embed_banks.py`). Any entry, bullet
  or skill change keeps the old vector, marks it stale (`services/bank.py`'s
  `clear_embedding`: only `updated_at` moves) and sends `pg_notify` on
  `bank_dirty`. The job listens, waits a minute for more, then embeds every
  stale bank, ones with no vector first. It also sweeps on start, on reconnect
  and every 6 hours. A Postgres advisory lock lets only one job work at a time.
  Run it with `uv run python -m app.scripts.embed_banks` (`--once` sweeps once)
  with a real `EMBEDDING_PROVIDER`. It needs `DIRECT_URL` (a session
  connection) to LISTEN.
- **A bank is stale** when `updated_at` is past `embedded_at`, or it has no
  vector (`bank_vectors.STALE`). `embedded_at` is the bank version the vector
  was made from, not the write time.
- **A vector is stored only for the version read** (`bank_vectors.store`): the
  write is conditional on `updated_at` being unchanged, and it keeps
  `updated_at` as it was. Home's kept matches are keyed on `updated_at`.
- **A recommendations request embeds only a bank with no vector**, and only
  where a provider is set, with a 10-second timeout (`REQUEST_EMBED_SECONDS`).
- **An empty bank (no entries, no skills) answers 404** and costs no call.

## Candidates (`queries/jobs/recommendations.py`)

`GET /jobs/recommended/{applicant_id}` applies the Jobs page's window and filters, then `score_jobs`
scores at most `CANDIDATES` of what is left: the nearest to the bank by
embedding, or the newest when the bank has no vector. Python scoring never runs
over the whole feed.

- **Two reads: ids from an HNSW index, then those rows by primary key.**
  `_candidates` asks `job_postings_embedding_hnsw_idx`, an HNSW index over
  `embedding::halfvec(768)`, for each set's nearest ids in one `UNION ALL`;
  `_read` reads only those rows. Reading every vector from TOAST was far too
  slow.
- **The ORDER BY is spelled as the index is** (`JOB_HALF`: `CAST(embedding AS
  HALFVEC(768)) <=> bank`), or the planner cannot use the index.
  `tests/test_recommended.py` EXPLAINs it.
- **Sorting is off for that one statement** (`_INDEX_ORDER`, undone by
  `_PLANNER_DEFAULTS`, both `SET LOCAL`), because the planner cannot see the
  TOAST read behind each vector. `hnsw.iterative_scan = relaxed_order` keeps
  the index scan reading until `LIMIT` rows pass the filters, or
  `hnsw.max_scan_tuples` (20,000) entries were read.
- **A set the index cannot fill is ranked exactly** (`_nearest_exactly`): one
  with fewer jobs than the cap, or a filter so narrow that the index holds too
  few of its jobs. Jobs with no vector come last, newest first. Filters that
  name their jobs (`job_ids`) take this query at once.
- **The index is approximate and half precision.** Its distance only picks the
  ids. Every score's similarity comes from the full vector in `_read`.
- **Skills are matched in the read, against each row's terms read once.**
  `_read` takes `strip(fts)` in an `OFFSET 0` subquery so each posting's terms
  come from TOAST once, not once per skill. Keep anything costly per row out of
  the candidates statement.
- **`score_job_sets` serves several sets at once**: each set is a condition on
  top of the filters, picked and capped on its own, and a job in two sets is
  read and scored once. `score_jobs` is the one-set case.
- **Kept results** (`queries/jobs/kept.py`, `home.py`): Home's result is kept
  for `HOME_CACHE_SECONDS` (600) and Best Match's scored lists in
  `kept.BEST_MATCH`, both keyed on what they were made from (the bank's
  `updated_at`, the newest `job_postings.updated_at`, a hash of the user's
  Tracker jobs, the filters). Any change is a new key. Only
  `fetch_recommended(keep=True)` keeps; auto apply and job alerts score fresh
  because their filters leave out applications the key does not cover.
- **The HNSW index costs every new vector a graph insert**, and the import
  clears a posting's vector on any change. If imports slow down or the index
  bloats, look first at why so many postings change.

## Similar jobs (`queries/jobs/similar.py`)

`GET /jobs/{job_id}/similar`, for the foot of a job's page, compares role tags
and title words in Postgres: no vector, no bank and no model call, so it works
on every stack. A default self-hosted stack stores no posting vectors
(`EMBEDDING_PROVIDER: none`), and a first version built on them showed nothing
there.

- **Closeness is the titles' trigram similarity, plus `SAME_ROLE` and
  `SAME_TYPE`.** A job with the same role needs a title similarity over 0.3, any
  other one over 0.5. Both were picked by reading results for real postings
  (2026-12-25).
- **`FILLER` words are dropped before titles are compared** ("Intern", "Summer
  2027"): with them, "Account Management Intern" matched every "Management
  Internship". A title of nothing else gets no list.
- **A copy is the same company and title in any place** (`same_job.read_title`),
  and one company gets two rows at most.

## `fetch_recommended()` and `GET /jobs/recommended/{applicant_id}`

Both in `routers/jobs.py`. `fetch_recommended(db, account, filters=,
min_match=, limit=, offset=)` loads the bank, has `score_jobs` score and sort,
applies `min_match` and the page, and returns `list[ScoredJob]`, best first. It
takes the account, not only its id, because the bank text reads the user's
identity. It checks no ownership, so its caller must. An empty bank raises
`EmptyBank` (404 at the route). It scores against the **experience bank**, never
an uploaded resume. Every filter and `min_match` applies before `offset`, so a
page never comes back short.

## Columns

`job_postings.embedding` and `experience_banks.embedding` are `vector(768)`;
`job_postings.fts` is a generated `tsvector`. `../../models/CLAUDE.md` has the
details. Tests: `tests/test_embeddings.py`, `tests/test_embed_banks.py`,
`tests/test_recommended.py`, and the notify in `tests/test_bank.py`.

## Still open

- Overlapping Experience dates count twice in the bank's years.
- Weights and the freshness curve are guesses until tuned on labelled data.
- Graduation date versus start term is not compared.
- A cold cache still costs a second or two on a first visit, because `_read`
  reads each picked row's vector and terms from TOAST. Storing vectors as
  `halfvec(768)` would keep them inline, at the cost of a table rewrite.
