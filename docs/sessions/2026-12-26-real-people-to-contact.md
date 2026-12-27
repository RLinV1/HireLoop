# Real people under Possible Connections (2026-12-26)

## What changed

- Possible Connections shows named people first, under People to Contact, each
  with a title, a reason, a source page and Draft a Note. The LinkedIn and
  Google searches moved below, under More Ways to Look.
- Find People searches the web on the user's own Anthropic or OpenAI key.
  Without one, Copy a Prompt for Claude or ChatGPT has their connected
  assistant search and save the people (`save_people_to_contact`).
- The people found are kept per user and company (`found_people`, migration
  `c3f8a1d6e920`).
- Draft a Note uses the user's own key when they have one.

## Decisions

- Raymond asked for real people with the links as extras. The old rule that
  the people found are never stored is reversed: they were gone on reload, and
  an assistant over MCP has nowhere else to put them.
- HireLoop still never opens LinkedIn or a source page. On an own key, a person
  whose source the search did not return is dropped.

- People are small cards with initials and the company's logo. Raymond asked for
  photos, then settled on initials and a LinkedIn link: LinkedIn's terms forbid
  taking its photos.
- Draft a Note opens a popup: the box in the card was too small to read.

## Left

- Not tried against a real Anthropic or OpenAI key, or a real Claude or ChatGPT.
- The search needs the migration, which the stack's `migrate` service runs.
