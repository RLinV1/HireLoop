# job-sources Specification

## Purpose

Where the Jobs page's postings come from besides company job boards: Simplify's and Jobright's public GitHub lists of software postings, read by the stack's `jobs` service (`backend/app/scraper/lists.py`).

## Requirements

### Requirement: Postings from Simplify's and Jobright's public lists

Each `jobs` round SHALL, after the board cycle and unless `JOBS_LISTS=0`, read
Simplify's and Jobright's public GitHub lists of software postings and add each
posting as a job whose `source` names the list.

#### Scenario: A posting only a list names
- **WHEN** Simplify's list names an active Software posting from the last 120 days that no board read found
- **THEN** the Jobs page lists it with Simplify's apply link and `source` `simplify`

#### Scenario: Turned off
- **WHEN** `JOBS_LISTS` is `0`
- **THEN** the round reads no list and adds no list posting

### Requirement: A board's own posting wins

A list posting SHALL NOT be added when a board-read job has the same link, the
same posting number on the same site, or the same company and title. A Jobright
posting SHALL NOT be added when Simplify lists the same company and title.

#### Scenario: Same posting behind another link shape
- **WHEN** Simplify lists `jobs.ashbyhq.com/acme/<id>/application` and a board read found `jobs.ashbyhq.com/acme/<id>`
- **THEN** only the board's job is listed

#### Scenario: A board finds a list posting later
- **WHEN** a board read finds a posting a list added earlier, under another link
- **THEN** the next round closes the list's copy with reason `replaced`

### Requirement: Only a whole list read closes its postings

A list posting SHALL close (`gone_from_board`) only when its list was read whole
and no longer names it. A list that failed or listed nothing SHALL close none.
A board feed's import SHALL NOT close a list posting.

#### Scenario: A list fails to load
- **WHEN** Jobright's file cannot be read in a round
- **THEN** every open Jobright posting stays open
