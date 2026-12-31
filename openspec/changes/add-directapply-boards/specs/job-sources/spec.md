## ADDED Requirements

### Requirement: DirectApply careers sites are read from their sitemap

The scraper SHALL read an employer's DirectApply careers site from its sitemap,
honouring robots.txt, and SHALL link each posting to the employer's own page.
A sitemap that names no posting SHALL count as an incomplete read. The posting's
page SHALL give its title, date, places and description.

#### Scenario: A brand of the employer
- **WHEN** Jobright lists a DISH TV job, and one EchoStar posting has the same title and place
- **THEN** the job opens EchoStar's own posting instead of jobright.ai

#### Scenario: Two postings fit
- **WHEN** two EchoStar postings have the job's title and place
- **THEN** the job keeps its jobright.ai link

#### Scenario: One title in many towns
- **WHEN** several postings with the job's title are in its state, and exactly one names its town
- **THEN** the job opens that posting

#### Scenario: Only another town's posting is left
- **WHEN** the one posting with the job's title in its state names another town
- **THEN** the job keeps its jobright.ai link

#### Scenario: A sitemap with no jobs
- **WHEN** the sitemap answers and names no posting
- **THEN** the board counts as unread and none of its postings close
