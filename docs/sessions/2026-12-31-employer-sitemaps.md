# Employers' own sitemaps

- **Asked:** a reader for employers whose careers site lists its jobs in a sitemap, so their Jobright jobs open the employer's page.
- **Done:** a DirectApply reader on the TalentBrew code, and EchoStar's board. 33 of the 35 DISH TV, EchoStar and Boost Mobile jobs Jobright listed in the last two weeks get the employer's link, measured with the backend's own matcher on a live read. The other two stay in doubt: EchoStar lists no such job in Milwaukee, and two in Franklin, NC. Eight sampled links showed the same title and town on EchoStar's page.
- **Also fixed:** a small town was matched by its state alone, so one title in many towns was always in doubt (12 of 35 before, 33 after) and the last one left in a state could take another town's job. A posting that names another town now never fits, on every board. Also, pages whose JSON-LD tag uses single quotes read as empty.
- **Not built, and why** (`scraper/docs/coverage.md`, "Employers' own sitemaps"): Public Storage and David's Bridal forbid automated reads in their terms. Domino's terms limit them and its sitemap names no city. Rack Room's and Premium Retail's sitemaps name no place.
- **Domino's dates:** `_can_be` would not refuse them. It refuses only a posting put up after Jobright first had the job. The rule is unchanged.
- **Needs Raymond:** Public Storage is the largest (333 jobs) and the code would be one pattern and one board. It needs the company's permission first.
