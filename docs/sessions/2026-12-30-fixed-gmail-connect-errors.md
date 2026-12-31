# 2026-12-30: fixed wording for Gmail connect errors

What changed (issue 581): Settings showed whatever text `?gmail_error=` held. The finish route now sends a code, and `frontend/src/lib/gmail-connect-errors.ts` turns it into HireLoop's own sentence.

Decisions: the API keeps answering a sentence, so nothing else that calls it changes. The website matches it word for word, and a test reads `backend/app` to catch a reworded sentence. Unknown codes and errors with a changing number show the general sentence.

Left: nothing.
