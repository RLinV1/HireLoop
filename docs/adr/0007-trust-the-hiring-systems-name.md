# 0007. A pool board is named by its own hiring system, and a person checks a sample

Status: accepted. Amends the discovery review rule in `scraper/CLAUDE.md` for
one source, the open-jobs pool.

## Context

The open-jobs list (CC0, `github.com/elliottdehn/open-jobs`) holds about
75,000 company job boards, frozen since 2026-10-10. About 15,600 are on
Greenhouse, Workable, Ashby and Lever and missing from `boards.csv`. The list
has slugs only, never company names, and a slug is never a name: a board under
the wrong name puts another company's name on real job cards. Reviewing every
board by hand does not scale.

## Decision

Discovery reads each pool board on a fixed day of a 16-day pass
(`discovery_pr.POOL_DAYS`), about 1,000 a run. A pool board is proposed only
when:

1. it lists a posting `shortlist.pick` keeps, so it would put a card on the
   Jobs page now; and
2. its hiring system names the company itself (`Provider.read_name`):
   Greenhouse's and Workable's board record, Lever's and Ashby's page title. A
   board the system does not name stays unproposed. So does one whose name is
   a careers page or a program (`board_read.NOT_A_COMPANY`).

The review page marks a fixed random sample of each run's pool boards, a tenth
and at least five (`discovery_review.sampled`). A person checks those names on
each company's own website. If any is wrong, they check that run's whole pool
and remove the wrong rows. Otherwise they merge the rest unread. Discovery
proposes through a reviewed change, never straight to the main branch.

## Consequences

- BambooHR and Recruitee pool boards are left out: neither names its company
  anywhere that may be read. Workday entries name a tenant but no careers
  site.
- A pool board with no early-career posting today is asked again about 16 days
  later, so a seasonal hirer arrives on a later pass.
- The pool is frozen. Growth after it comes from the other discovery sources.
- Trusting a system's name with no sample was rejected: a name that is an
  agency or a parent company would go unnoticed.
