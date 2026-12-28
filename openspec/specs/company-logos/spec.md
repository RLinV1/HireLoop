# company-logos Specification

## Purpose

Company logos on job cards: the logo each employer uploaded to its job board, read once by the stack's `jobs` service, and each company website's own icon, read once and served by the stack (`backend/app/services/company_logos.py`), with the company's initials when there is neither.

## Requirements

### Requirement: Board logos are read once and reach every job of the board

The `jobs` service SHALL read a board's own page for its uploaded logo and company website once, the first round the board keeps a job, store the answer on the board, and set it on the board's jobs that have no logo yet. It SHALL NOT store a Google favicon link as a job's logo.

#### Scenario: A board with an uploaded logo

- **WHEN** a board's page shows a logo the employer uploaded and names the website `careers.acme.com`
- **THEN** the board's jobs get that logo and the company domain `acme.com`, and the page is not read again in later rounds

#### Scenario: A board with only a website

- **WHEN** a board's page has no uploaded logo but names the website `acme.com`
- **THEN** its jobs get the company domain `acme.com` and no logo link

### Requirement: Website icons are served from the stack

The API SHALL serve a company website's own icon at `GET /company-logos/{domain}`, read from that website at most once per 30 days (7 when it answered with no icon) and kept in the database. It SHALL answer 404 without reading anything for a domain no job posting names, SHALL read only from public addresses, and SHALL send each request to the address it checked.

#### Scenario: First and later asks

- **WHEN** the Jobs page asks for `acme.com`'s icon twice and a posting names `acme.com`
- **THEN** the website is read once and both answers are the same image

#### Scenario: A domain no posting names

- **WHEN** anyone asks for `internal.example`
- **THEN** the API answers 404 and reads nothing

#### Scenario: A name that resolves differently on connect

- **WHEN** `acme.com` resolves to a public address for the check
- **THEN** the request is sent to that address, with `acme.com` as its Host and TLS name, and never to whatever the name resolves to later

### Requirement: A website not reached is tried again soon

A read that could not reach the website just now (a timeout, a network error, a 5xx, an unreadable robots.txt) SHALL store nothing and SHALL be tried again after 15 minutes. Until then the API SHALL serve an icon stored earlier, or answer 404 with `Cache-Control: no-store`.

#### Scenario: A site that times out

- **WHEN** reading `acme.com` times out and no icon is stored
- **THEN** the API answers 404 `no-store`, stores no miss, and reads the site again on an ask after 15 minutes

#### Scenario: A site that times out with an old icon

- **WHEN** reading `acme.com` times out and an icon from an earlier read is stored
- **THEN** the API serves that icon

### Requirement: A job card's logo comes from the stack or the employer

A job card SHALL show, first that loads: Brandfetch's icon only when the self-hoster set `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID`, the logo uploaded to the job board, the website's icon from the stack, then the company's initials. It SHALL NOT load Google's favicon service.

#### Scenario: Default stack

- **WHEN** a job has no uploaded logo and the company domain `wsp.com`
- **THEN** the card loads `/company-logos/wsp.com`, and shows initials if that has no image

### Requirement: Logo reads can be turned off

With `COMPANY_LOGOS=0`, HireLoop SHALL read no board page for a logo and no company website, and job cards SHALL show uploaded logos already stored or initials.

#### Scenario: Turned off

- **WHEN** `COMPANY_LOGOS` is `0`
- **THEN** the `jobs` service reads no logo page and `GET /company-logos/{domain}` answers 404 without reading the website

### Requirement: Jobs the cycle didn't read get logos too

Each `jobs` round SHALL, unless `COMPANY_LOGOS=0`, give every open scraped job with no logo and no company domain the logo of the board that lists it or that its apply link names, else the domain of the employer's own site its link is on, else the logo of another job of the same company.

#### Scenario: A list job on a hiring system

- **WHEN** Simplify lists a job at `jobs.ashbyhq.com/acme/...` and Acme's Ashby board shows an uploaded logo
- **THEN** after the round the job has that logo and Acme's domain

#### Scenario: A job on the employer's own site

- **WHEN** a job's apply link is `careers.globex.com/jobs/1` and no board names it
- **THEN** the job gets the company domain `globex.com`, and other Globex jobs with nothing get the same

### Requirement: An import keeps a stored logo

An import SHALL NOT replace a job's stored logo or company domain with an empty one.

#### Scenario: A list re-imports its job

- **WHEN** a job has a logo and the next round's list import names none
- **THEN** the job keeps its logo

### Requirement: A job a student added shows a logo for that student's company
When two or more students add the same link by hand and type different
companies, HireLoop SHALL NOT show one student the logo or company website
that came from another student's company. It SHALL show the logo of the
company that student typed when the job's own link gives one, and no logo
otherwise.

#### Scenario: A second student types another company for the same link
- **WHEN** one student adds a job link as one company, and a second student adds the same link as another company
- **THEN** the second student's tracker, Cover Letters page and cover letters show the logo from the job link's own site, or none, never the first student's company logo

#### Scenario: Both students type the same company
- **WHEN** two students add the same link with the same company
- **THEN** both see the logo the first add found

### Requirement: The www host's favicon is tried when no home page can be read

When no home page of a domain can be read, the API SHALL also try `/favicon.ico` on `www.<domain>`, after the bare domain, within the same limits. It SHALL honour that host's own robots.txt, read only from public addresses, and accept only images by their bytes. It SHALL NOT work around a site's refusal.

#### Scenario: Home pages refuse, www icon is open

- **WHEN** `acme.com` and `www.acme.com` answer 403 to their home pages and `www.acme.com/favicon.ico` is an image
- **THEN** the API serves that image

#### Scenario: www robots.txt disallows the icon

- **WHEN** `www.acme.com/robots.txt` disallows `/favicon.ico`
- **THEN** that icon is not requested

#### Scenario: The icon is refused too

- **WHEN** every request to `acme.com` answers 403
- **THEN** the domain is a miss and the card shows initials

### Requirement: An older miss is read again

A miss stored before 2026-12-17 21:00 UTC SHALL count as stale, so the site is read again once instead of waiting out its 7 days.

#### Scenario: A miss from before the fix

- **WHEN** a stored miss is older than 2026-12-17 21:00 UTC and the icon is asked for
- **THEN** the website is read again and the answer is stored

### Requirement: A website's icon is shown at its largest size
The API SHALL keep the largest icon it finds among a website's first few, measured in pixels, and SHALL serve only the largest size inside an ICO file. An icon under 40 pixels, or a tiny one blown up to a larger size, SHALL count as none, so the company's initials show.

#### Scenario: An ICO of several sizes
- **WHEN** a website's `favicon.ico` holds 16 and 256 pixel images
- **THEN** the job card draws the 256 pixel one

#### Scenario: Only a tiny icon
- **WHEN** the largest icon a website offers is 16 pixels wide
- **THEN** the card shows the company's initials

#### Scenario: A tiny icon blown up
- **WHEN** a website's 256 pixel icon is a 16 pixel one with every pixel enlarged
- **THEN** another icon of the site is used, or the company's initials

### Requirement: A logo sits on white in both themes

The website SHALL draw a company's logo on a white tile in the light and dark themes.

#### Scenario: A see-through logo with dark lettering

- **WHEN** the website is in dark mode and a company's logo is a see-through image with black letters
- **THEN** the letters show on a white tile
