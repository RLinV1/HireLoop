## ADDED Requirements

### Requirement: Several openings of one job are one card

When one board lists one job several times, with the same company, title and place, the postings SHALL stay separate jobs, and the Jobs page SHALL draw them as one card with the number of openings. The card SHALL let the person open each opening's own page, with its date and posting number, and its buttons SHALL act on the one opening it shows. Counts and Load More SHALL still count postings. An opening the person saved, applied to or marked Not Interested SHALL leave the card's count.

#### Scenario: A board lists four openings

- **WHEN** one board lists four postings with one title and one place
- **THEN** the Jobs page shows one card with 4 Openings, and each of the four opens from it

#### Scenario: The person saves the opening on the card

- **WHEN** the person saves the opening a card shows, and another opening of it is on the page
- **THEN** that other opening becomes the card, with one fewer opening

#### Scenario: Another board or another place

- **WHEN** a company lists a job with the same title on another of its boards, or in another place
- **THEN** each is its own card
