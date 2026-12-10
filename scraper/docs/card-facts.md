# Card facts: how `details.py` and `shortlist.py` read them

The six facts on a job's card (location, job type, pay, work style, level, and years
or start term) and visa sponsorship. Reached from `../CLAUDE.md`. Every rule below
was seen in a real posting and has a test in `tests/test_details.py`.

## Order of trust

The provider's own field first (Ashby `employmentType` and `compensation`, Lever
`commitment` and `salaryRange`, Greenhouse `pay_input_ranges`, Workable `type` and
`salary_*`, Recruitee `employment_type_code`, BambooHR `compensation`, Workday
`timeType` and `remoteType`), then the description by `details.py`, then only a
measured rule. What none states stays null and the card says "not listed".

**Facts are read from the whole description when it is fetched**, before the cut to
`DESCRIPTION_CHARS`. Pay is often the last line, under a long benefits section. So
`--offline` finds no new facts: a pattern change needs a live run and a
`PAGE_VERSION` bump.

`details.py` is regex over prose, so it is fussy:

- **Statements about this role only.** "Not considering remote or part-time",
  "full-time or part-time internship" and "post-internship opportunities
  (full-time)" are all in live descriptions. A posting offering both types has none.
- **A ceiling is not a minimum** ("less than 2 years"). Of several minimums the
  lowest is the bar.
- **A role's facts come whole from one posting**: the copy it links, or the first
  copy with a page. Never field by field across copies.
- **"Intern" is not a job type.** The description decides the hours.

## Pay

- **Pay keeps its period.** The feed carries `week` and `month` beside `hour` and
  `year`; $8,000 a month for twelve weeks is not $96,000 a year. An amount its label
  contradicts loses the label. `feed.salary` always writes a range
  (`salary_min`/`salary_max`, equal for one amount).
- **A period right after an amount proves pay** ("$34/hour"), unless the money is
  something else just before it (`_NOT_PAY_BEFORE`: save, budget, 401(k), allowance).
- **A currency can be a code with no symbol** ("800 USD monthly", "CAD $30-50/hour"),
  thousands can be ".", and a range's low end can be short ("€55-65,000").
- **Cents belong to the amount** (`_NUMBER`): "$61,900.00 to $141,000.00" must not
  read as "$61,900".
- **A pay word is a whole word, and an amount's own sentence is its label**
  (`_PAID`): "base" inside "quota-based" and "rate" inside "operate" are not pay.
- **A range's low end may carry its unit or code, and "between … and" is a range**
  (`_LOW_END`, `_BETWEEN`): "$50/hr - $70/hr", "$30CAD to $45CAD". "and" joins a
  range only after "between" ("$40/hr and a $2,000 stipend" is pay and a perk).
- `$120M` raised is not pay.

## Work style, job type, start term

- **Work style is inferred** (`shortlist._work_style`) in this order: what the posting
  states (the board's field, or a sentence like "an in-office work environment");
  then what the company's other postings state, most often; then "On site" for a
  posting that names a place and never mentions remote, hybrid or working from home.
  On a sample the order was right 87% of the time, "On site" alone 70%. Only
  specific hybrid wording counts as stated ("3 days a week in the office", "hybrid
  schedule"): a bare "hybrid" was wrong far too often ("hybrid cloud").
- A LinkedIn tag (`#LI-Hybrid`) is the employer's own label and wins. Hybrid beside
  On site is Hybrid. "Remote" and "hybrid" block the On-site guess only when about
  work (`shortlist.FLEXIBLE`).
- **Job type is the other inferred fact** (`shortlist._job_type`): what the posting
  states, then full-time for a new-grad role (every new-grad posting that stated a
  type said full-time). A stated type always wins. It runs in `pick`, so `--offline`
  applies it. **An internship is never inferred**: the feed writes every internship
  as `internship` with the level `student`.
- **A start term comes from the title first** ("Software Engineer Intern (2027)").
  The description can name the season or month, but only of the title's year; a year
  alone in a description is as likely a founding date. Years are any 20xx near today
  (`details._near`), so no pattern needs editing as the calendar moves. A date range
  in the title starts at its first month. With no year anywhere, a bare month or
  season stands.

## Visa sponsorship

`Facts.sponsorship` is read by `details.sponsorship` from the whole description.
Its four values are part of the feed's contract with `backend/app/schemas/jobs.py`;
a new value is a change on both sides.

| value | meaning |
|---|---|
| `citizens_only` | US citizenship, or a US security clearance, is required |
| `no_sponsorship` | the role will not sponsor a visa, or requires a US person |
| `sponsors` | the posting says it sponsors |
| `None` | nothing usable, which is most postings |

Rules (`TestSponsorship`):

- **Read sentence by sentence; strongest wins.** Citizens only beats no, no beats
  yes. "U.S." is rewritten first so it does not end the sentence.
- **A "U.S. person" is not only a citizen.** ITAR's definition includes green card
  holders, refugees and asylees, so "citizen, lawful permanent resident … or
  protected individual" is `no_sponsorship`, never `citizens_only`. If the posting
  also offers an export licence instead ("or be eligible to obtain the required
  authorizations"), it says nothing, since a visa holder can still be hired. The
  licence must follow a US-person requirement (in its sentence or ~300 characters
  after) and then answers every such requirement in the posting.
- **A clearance counts only when it is US and required.** A US marker is needed
  (Secret, TS/SCI, DoD, polygraph). "A plus", "may be required", and any list headed
  as optional (`_under_preferred`) do not count.
- **Only the nearest heading decides** (`_under_preferred`). A bulleted line is an
  item, never a heading.
- **OPT and CPT are not sponsorship.** They are the student's own authorization, so
  "OPT/CPT eligible" is `None`, and so is a sponsorship that names only them. One
  that names an employer's visa beside them stands.
- **Statements about this role only.** "Sponsorship for an export license",
  "company-sponsored events", and "we sponsor visas for full-time positions" (`None`
  on internships, which is why the function takes the title) say nothing.
- **Negations need their sponsor word, in the same clause.** "We are not able to
  sponsor visas" is a no; a negation stops at a comma that starts a new clause but
  not at one around an aside. "Candidates who require sponsorship will not be
  considered" is a no.
- **A need is the candidate's only before the offer.** "We can sponsor visas if
  required" is a yes.
- Known misses, left `None` on purpose: a requirement list with no heading and no
  verb; "authorized to work in the US now and in the future" with no word of
  sponsorship.

`TestConstructedGuards` is the one test class with built sentences no live posting
said; keep them there only.

## Measuring a change

Compare every fact before and after on the whole feed and read every *changed*
value, not only newly filled ones. That caught regressions (a title range read from
its end, a currency code before the symbol, "lease" matching inside "please").
Audit "not listed" facts against the source: most gaps are honest, and the rest
became patterns with their posting's sentence in `TestAuditFindings`.
