# US jobs only

- Raymond's call: US jobs only, for now. The rule and its exceptions are in `docs/job-pipeline.md`.
- On the live site 2,924 of 16,899 open jobs from the last two weeks are only abroad; they close in the first round after the deploy.
- Checking before filtering found 151 US jobs filed abroad, nearly all in Pennsylvania ("PA" was looked up as a city and found Chongqing). Fixed in `location_resolver.py`.
- Known misses: about six jobs whose place is only a hospital name or a street address are read as places abroad, and will be left out.
- Left: company job boards with only foreign jobs are still read each round, which wastes requests. Drop the rule in `prepare` and `keep_us_jobs` to bring other countries back.
