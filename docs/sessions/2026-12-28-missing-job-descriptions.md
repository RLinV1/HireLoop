# Missing job descriptions

- Found while checking the live site after US jobs only: about 1,000 open jobs from boards had no description. Causes and rules: `scraper/CLAUDE.md` (pages) and the OpenSpec change `missing-job-descriptions`.
- Checked on real pages: five SuccessFactors sites, three JazzHR ones, and dropped titles on NerdWallet's Ashby and Palantir's Lever boards all give text now. TikTok did not answer from here, so its fix is checked only through the same code path.
- Migration `b3e7d1f4a926` is data only. Its jobs are read in the first round after the deploy, up to 500 a round, so the backlog takes two or three rounds.
- Not covered: Workday boards that refuse the live server, and jobs that link only to jobright.ai, which carry no description by design.
