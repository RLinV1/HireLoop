# SpeedyApply's lists and descriptions for list jobs

- Raymond asked for a legitimate way to get the Workday jobs the bot check hides. SpeedyApply's public lists carry the employers' links, so they are now a third public list. Going round the check (a browser's user agent, proxies) was asked about and declined.
- He also asked for no duplicates and filled-in job details. Between lists, Simplify wins, then SpeedyApply, then Jobright. A new step reads each list job's own page for its description.
- Tried on real pages on 2026-12-28: Greenhouse, JazzHR, Oracle, Workable, Rippling, BambooHR and Jobvite gave descriptions. Workday refused; iCIMS and SmartRecruiters disallow those pages in robots.txt. Those jobs keep the list's title, place, pay and link until a board read or the snapshot has the full posting.
- Migration `b4d9e2a7f613` widens a check constraint. The deploy applies it.

**Left:** other public lists were measured but not added: Notify (`notify-careers`, weekly, every field, no license, about 970 more recent Workday jobs), CareerKernel (CC BY 4.0, about 125) and ApplyGuy (CC BY 4.0, few). Raymond decides. Google's Custom Search API is closed to new customers and ends on 2027-01-01, so it is no way in.
