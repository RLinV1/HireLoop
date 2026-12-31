# Links switch company by company

- After #560 went live no link had switched: the switch ran at the end of a round, and deploys kept restarting it. Raymond asked for it sooner.
- `_writer` now calls `link_employers` after each stored batch. It uses the same match rules as `refresh_lists` (`_Employers`) and commits by itself.
- Tried on the live site's 17,434 jobs with the postings read for #560: 101 jobs at 100 companies switch, in 2.8 seconds. The 365 in the #560 note counted all of Jobright's lists, which hold jobs the site does not show.

**Left:** a normal round still skips quiet boards, so a company with several boards can wait for a round that reads them all. Check `jobs_linked` in the "Round done" log line after the deploy.
