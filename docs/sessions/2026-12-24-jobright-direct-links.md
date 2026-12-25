# 2026-12-24: Jobright jobs: employer links, no copies, true dates

- Raymond asked for direct links instead of jobright.ai, no duplicates across sources, and true dates for jobs Jobright lists again.
- **Dates.** The first 8 hex digits of a Jobright job id are the time it was first added. The earlier of that and the listed day is the date. Stored jobs correct themselves on the next round. Of 475 open Jobright jobs, 276 move back and 242 leave the two-week page.
- **Links.** When exactly one posting on the company's own boards fits, the job's row moves to the employer's link and becomes that board's job. The board cycle hands its postings to the list step in memory, because `job_sources` keeps links and no titles. No migration, no new request.
- **Why the job loses its Jobright label:** the board's two-read rule closes it, its description gets read, and Jobright's list (7 days long) no longer closes it early.
- **Copies.** 18 of the 475 are the same job as an open Simplify or board job, and Jobright's own copies fold 59 more. Exact title alone no longer joins two jobs in different cities, for Simplify's list too.
- **Measured part of the links only.** Titles the filter dropped are stored nowhere, so the share of direct links could be checked only on Workday, whose links spell the title: 10 of the 30 jobs at companies whose Workday board was read. 123 jobs are at a company with a board read so far. **Open:** read `direct` in the "Lists:" log line after a few rounds.
- jobright.ai was not requested. Nothing was scraped or written to the running stack.
- **Open:** names that differ between the list and `boards.csv` ("Palantir Technologies" and "Palantir", "SambaNova" and "SambaNova Systems", "CACI International" and "CACI") find no board. Dropping "Technologies" or "Systems" from every name would join different companies (Relay, Cook, Kinetic).
- **Open:** companies with the most Jobright jobs and no board: BAE Systems 25, Lockheed Martin 16, IBM 12, ByteDance 7, General Atomics 8 (two names), Amazon 5, Qualcomm 4, Teradyne 4, Infosys 4, CGI 4.
