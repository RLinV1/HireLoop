# Description sections

`workit_scraper/sections.py` splits a posting's description into the sections its
headings name. This file holds the rules and the reasons behind them. Measurements
from the work that built it are not repeated; re-measure with the gold set and a
heading audit before you change anything.

## Why split at all

A description is stored as one text block, cut at `DESCRIPTION_CHARS` (8,000). A
third of it is the company's pitch, benefits, legal notices and how to apply. Three
readers want less than all of it:

1. **Storage.** Cutting only the kept sections keeps more requirements in the same
   size.
2. **Matching.** Benefits and EEO text are the same in every posting from one
   company, so they pull its postings together whatever the role.
3. **Search, Scout and Tailor** should not read boilerplate.

## The sections

`intro` (text before the first heading), `company`, `role`, `responsibilities`,
`requirements` (export control included), `preferred`, `pay`, `benefits`,
`logistics`, `apply`, `legal`. The order of `SECTIONS` decides headings two sections
could claim; each choice has a test in `tests/test_sections.py`:

- export control before legal ("Export Compliance" is a requirement);
- legal before pay ("Pay Transparency Disclosure" is a notice);
- benefits before pay ("Compensation & Benefits" opens the perks list);
- preferred before requirements; responsibilities before role;
- "About <name>" is the company only after every role pattern failed, so "About the
  role" stays the role.

**What is kept** (`sections.KEPT`, in this order): the intro (no heading), Overview,
Responsibilities, Requirements, Preferred Qualifications, Pay, Details. After them
come the extras (`sections.EXTRA`): Benefits, How to Apply, About the Company. The
Jobs page shows the extras last and folded. Only legal is dropped. The extras are
kept because dropping them hid what employers wrote about the job under a perks or
"About Us" heading.

Who reads what: the Jobs page and Scout and search read the stored text, extras
included. Matching's embedding, the keyword match and Tailor read only the job's
sections (`backend/app/services/matching/embeddings.py`, `job_text` and `job_part`,
which stop at the extras).

**The headings are part of the feed's contract.** The backend finds matching's parts
by these exact lines, and the job page draws an icon beside each
(`SECTION_ICONS` in `frontend/src/app/(seeker)/jobs/[jobId]/description.tsx`).
Rename one in `KEPT`, in `job_text` and in `SECTION_ICONS` in the same change, or
postings quietly embed their whole description and lose the icon.

`providers.text._page` stores `cap(kept(full))`. Card facts are read from the whole
text first, so a pay line under Benefits still reaches the card.

Guards:

- A line that is only a kept heading is dropped from the text, so the backend never
  reads a content line as the start of a section.
- **A description that keeps nothing, or under a tenth of its text, is kept whole**:
  the headings were misread. (A whole posting under "About Bose" would otherwise
  lose everything but its pay line.)
- Workday's "Job Description" heading opens no section.
- The role's heading is Overview, not "About the Role": the job page already puts
  the description under its own "About the Role".
- Stored lists use "• item"; the page's markup tells the scraper heading from list
  item.

## How a heading is told from content

A heading is a short line (60 characters, 9 words at most), starts with a capital,
does not end with a period, holds no comma unless it ends with a colon, and names a
section. Then:

- **A line that starts with a typed bullet is a list item, never a heading.**
  Stripping the glyph first let Workday's "• Perform other duties as assigned"
  open Responsibilities and swallow the real heading after it.
- **A heading of the section already open is content** (under Benefits, "Commuter
  benefits" is an item).
- **A heading needs a line of content before another can open.** A list's first item
  often looks like a heading ("What we offer", then "Market competitive
  compensation structure").
- **The HTML guides it** (`providers.plain_lines`): a list item never opens a
  section, and a marked heading is read by its words alone.
- **A marked heading no pattern names ends the company's section** and opens
  Overview. A left-out section otherwise runs on until a heading a pattern names,
  and one unnamed heading after "About Us" once hid a whole job.
- **A loose word is a whole heading only**: "insurance" or "retirement" inside a
  line would read "Knowledge of insurance claims" as benefits and drop the list.
  "Why <name>" is the company, except "Why this role" and "Why join us".
- **A pay-sounding line inside a benefits list is an item** ("Life assurance worth
  4x your annual salary").
- "What you can expect" is Responsibilities; "What you'll gain" stays Benefits;
  "The Company" is the company's pitch; "Internship Information" is Details.

## What a line says

Headings decide most lines; what a line says decides the rest
(`_sorted_lines`, `_said`). Each rule stays only if it fixes more gold lines than it
breaks, in both gold groups.

- An inline label ("Overview: This is the team…") moves its own line to that
  section; a label inside a list covers itself alone ("Location: Austin, TX" among
  duties goes to Details). A "Bonus:" item in a requirements list goes to Preferred.
- A pay sentence goes to Pay from any section. Pay is the card's own reader
  (`details.pay`), so the card and the Pay section agree. A perk with a price
  ("$250 monthly lunch stipend") stays put unless the line also speaks of pay.
- A moved line loses a label that names another section, or it changes on the next
  read.
- An equal-opportunity line is dropped even from a kept section.
- A nice-to-have goes to Preferred; a qualification in a duties list, and a
  work-eligibility line, go to Requirements; a named perk or a how-to-apply line
  leaves the job's sections for Benefits or How to Apply.
- **Export control is not dropped.** "Must be eligible to access U.S.
  export-controlled technology" is a requirement. Filed as legal, a whole ITAR
  section left the job page and nothing said who could take the job.
- After any change re-run the heading audit (every heading counted by section, plus
  every unmatched short line seen several times) and check `kept(kept(text)) ==
  kept(text)` on the whole feed. The first patterns missed plain "Responsibilities"
  because `\bresponsibilit\b` needs a boundary the word does not have.

## Learned headings

A heading no pattern names is looked up in `learned_headings.json`, labels a model
gave once.

- `label_headings.py` collects every heading-shaped line no pattern or learned label
  names and asks Groq (`openai/gpt-oss-20b`, `HEADINGS_MODEL` changes it) with its
  own `GROQ_API_KEY`, never Scout's, so a first run never spends Scout's quota.
- **Patterns always win**, and "none" keeps a line as content.
- **A learned label never sends job text where it should not go** (`_hides`): one
  naming legal cannot end a job section, and one naming an extra cannot end a
  section matching reads.
- **Never during a scrape.** Groq takes about 30 requests a minute, a run reads
  thousands of pages, and each page is stored once. It is a committed file.
- After adding labels: read the diff (a list item labeled as a heading splits its
  list), score each new label on the gold set, set a label that loses gold lines to
  "none", and bump `PAGE_VERSION`, or stored postings never get it.

## The gold test set

`tests/test_sections_gold.py` scores labeled postings in two groups: boards that send
HTML (Greenhouse, Ashby, Lever) and Workday, which is most of the feed. Labels follow
`sections-gold-guide.md`. The report scores where each line shows and how much job
text the stored text hides. Floors only go up and ceilings only come down; a change
that worsens one is a regression even if it fixes the posting it was written for.
The one exception is a trade recorded in the test and here. Run the report after
any change.
