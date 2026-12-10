# Embedding and scoring invariants

## Scoring calibration

- Weights are provisional: semantic 45%, bank-skill coverage 25%, title
  overlap 15%, experience fit 15%. A match is a ranking score, not a
  probability.
- Skills match independently by English full-text search. Coverage is matched
  distinct bank skills over distinct nonblank bank skills (denominator capped at
  `SKILL_CEILING`), never normalized against other results. Filtering must not
  change a retained job's skill score. English stemming does not reliably tell
  C, C++ and C# apart; multiword skills need all their words, not an exact
  phrase.
- `experience_years()` takes the union of dated intervals; a missing end is
  ongoing through today, a missing start adds nothing, overlaps count once.
  Parsed dates are estimates, so experience fit is an additive signal, never an
  exclusion gate. The recommender reads years from
  `bank_input.years_of_experience()`, which does not merge overlaps yet.
  Graduation eligibility is not inferred from start term.
- Freshness falls from 1.0 to 0.85 across 300 days and cannot boost future
  dates. The final score is the weighted sum times freshness, raised to
  `CURVE_POWER` (0.6), rounded and clamped to 0-100.
- Skill highlights name only matched skills; experience warnings survive the
  three-highlight cap. Equal integer scores sort by unrounded score, then job id.
- Rule tests establish consistency only. Tune weights on human-labelled
  resume/job pairs, evaluated on held-out examples, before claiming better
  recommendations.

## Vector compatibility

Every stored embedding comes from one provider and model (default Ollama
`qwen3-embedding:4b`) cut to 768 dimensions. There is no `embedding_model`
column.

- Keep the model and dimensions fixed across job and bank vectors. Equal
  dimensions alone do not make vectors from different models comparable.
- Reject responses that are not finite 768-dimensional vectors.
- A model or dimension change requires clearing and rebuilding all stored
  vectors before semantic comparisons resume. Never infer provenance from old
  vectors or mix models.
- Experiment on a local database, never one you care about.
