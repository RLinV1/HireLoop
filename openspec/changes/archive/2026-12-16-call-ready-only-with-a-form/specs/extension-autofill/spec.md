## MODIFIED Requirements

### Requirement: Nothing filled, or only an email box, is never Ready

A queue tab SHALL NOT be Ready when its fill touched no field, when the only fields it filled were the page's own pickers (language, country, location, city, state), or when it filled only email and phone boxes. The first two count as a page with no form and the last as a sign-in step the applicant sends.

#### Scenario: A page where nothing matched

- **WHEN** a fill finds only fields it does not touch
- **THEN** the page counts as having no form, and a tab still on filling shows needs you

#### Scenario: Only an email box

- **WHEN** a first step asks only for an email and the fill fills it
- **THEN** the tab shows needs you

#### Scenario: A language picker in the footer

- **WHEN** a job description's only filled field is the language picker in its footer
- **THEN** the page counts as having no form, and the tab shows needs you

#### Scenario: Email and phone only

- **WHEN** a first step asks only for an email and a phone and the fill fills both
- **THEN** the tab shows needs you, and shows Ready once a field such as a first name is also filled

### Requirement: A queued job opens on the page that holds its form

When the posting's site keeps its application form on a page of its own, Auto Apply SHALL open the queued job on that page: Lever `/apply`, Ashby `/application`, Rippling `/apply`, Workable `/apply/`, Oracle `/apply/email`, iCIMS `/login` and TikTok `/resume/<id>/apply`. Any other address SHALL open as given.

#### Scenario: A Lever posting

- **WHEN** a queued job's address is a Lever posting such as `https://jobs.lever.co/acme/<id>`
- **THEN** its tab opens on `https://jobs.lever.co/acme/<id>/apply`

#### Scenario: An iCIMS posting with a query

- **WHEN** a queued job's address is an iCIMS posting ending in `/job?mobile=false`
- **THEN** its tab opens on the same page ending in `/login?mobile=false`

#### Scenario: A TikTok posting

- **WHEN** a queued job's address is `https://lifeattiktok.com/search/<id>`
- **THEN** its tab opens on `https://lifeattiktok.com/resume/<id>/apply`, which asks the applicant to sign in to TikTok, and the extension does not sign in

#### Scenario: The address already is the form

- **WHEN** a queued job's address already ends in the form page, such as `/apply` on Lever or `/apply/email` on Oracle
- **THEN** its tab opens on that address unchanged

#### Scenario: Not a hiring system's posting

- **WHEN** a queued job's address is a company page, a hiring system's list of jobs, or a host that only looks like a hiring system
- **THEN** its tab opens on that address unchanged
