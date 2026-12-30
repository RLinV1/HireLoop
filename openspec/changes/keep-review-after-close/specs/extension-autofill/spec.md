## ADDED Requirements

### Requirement: Closing the panel keeps the review
When the panel closes, the page SHALL keep its review, and the panel SHALL show the same review when it opens again on that page. Filling the next Workday step SHALL stop while the panel is closed. Leaving the page, signing out, or changing the server or account SHALL end the review.

#### Scenario: Close and open again
- **WHEN** the user fills a page, closes the panel and opens it again
- **THEN** the panel shows the same filled, needs-you and written question rows

#### Scenario: Sign out
- **WHEN** the user signs out
- **THEN** every open page's review ends, and opening the panel shows none of it
