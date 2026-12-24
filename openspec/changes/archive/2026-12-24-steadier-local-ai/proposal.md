## Why

The small local model made things up in letters and dropped results such as
"40%" when it tailored a resume. It ran with the settings it ships with:
temperature 1 and a presence penalty that pushes it away from words already
used. The tailoring prompt also told it to add tools the job needs, against its
own rule never to invent.

## What Changes

- The stack's own Ollama is asked at temperature 0.2 with no presence penalty. Hosted models are unchanged.
- A tailored bullet that loses a number is dropped, and the bullet stays as it was.
- The tailoring prompt asks for every number to be kept and no longer offers to add tools.

## Impact

`scout/` (the endpoint's settings), `backend/app/services/local_models.py` and `tailor.py`. No bigger model, no migration.
