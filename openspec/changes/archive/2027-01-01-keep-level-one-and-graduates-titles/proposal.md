## Why

A search for entry-level software jobs in New York came back nearly empty. Comparing company job boards with the feed showed two kinds of entry-level titles the scraper dropped: "Software Engineer - December 2026 Graduates" (the rule knew "graduate", not "graduates") and "Software Engineer I" when the description names no years.

## What Changes

- "Graduates" in a title counts as new grad, as "graduate" does.
- A level-one title ("Engineer I", "Engineer 1") is entry level unless its description asks for more than one year of experience.

On 3,355 postings from the last two weeks on Ashby and Lever boards, kept postings go from 225 to 239.

## Impact

Scraper only. No API change and no migration. Each board's next read brings the jobs in.
