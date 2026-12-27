# Real people under Possible Connections

## Why

Possible Connections mostly shows links to LinkedIn and Google searches.
Raymond wants to see real people, with the links kept as extras. A web search
that names people exists, but only when the server has its own search model,
which the live site never has, and the people vanish on reload.

## What Changes

- The search runs on the applicant's own Anthropic or OpenAI key, with that
  provider's web search. It doesn't count against the daily limit. Only people
  whose source is a page the search returned are kept.
- Without a key, the applicant copies a prompt for their own Claude or
  ChatGPT, which saves the people it finds with a new MCP tool,
  `save_people_to_contact`.
- The people found are kept for the applicant, per company, and show at once
  the next time.
- People come first. The search links move under "More Ways to Look".
- A drafted note uses the applicant's own key too.

## Impact

- New table `found_people` (migration `c3f8a1d6e920`), one new MCP tool.
- HireLoop still opens no LinkedIn page and no source page.
