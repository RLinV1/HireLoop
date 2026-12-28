# One job per Eightfold link

- Submitting an Eightfold form (`/careers/apply?pid=<id>`) tracked a second job, because its listed posting is at `/careers/job/<id>`. `eightfold_job` in `queries/applications.py` now names the job by host and id, as `greenhouse_job` does for Greenhouse. Ids are unique only within one host.
- The same match now serves the resume and ATS score lookup (`posting_for_page`) and the feed import's take-over. For Greenhouse, the lookup gains its embedded forms too.
- An Eightfold link that names an id never falls back to the bare link: every form shares `/careers/apply`, so that could pick another job.

**Left:** a second job already on a Tracker stays there until the person removes it. `save_claude_letter` still links a letter by exact page address only.
