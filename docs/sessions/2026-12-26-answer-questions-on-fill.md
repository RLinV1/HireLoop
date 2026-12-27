# Fill answers written questions by itself (2026-12-26)

Raymond asked for it, on by default. Before, each question needed its own press.

- Setting: `chrome.storage.local.answerOnFill`, on unless false, in the
  extension's Settings under the button's own setting. Hiding the buttons turns
  it off too, since the notes that say an answer is AI-written go with them.
- `answerAll` in `question-button.js` runs after `keepAnswers`, so a saved
  answer from last time is never drafted over. Drafts run one at a time: a local
  model answers one question at a time anyway, and the first failure stops the rest.
- With Claude, one request holds every question. A waiting form now ends its
  request when the page is left, or 20 abandoned fills would fill the limit of
  open requests for a day.
- **Submit for me** skips a form that holds an AI answer (`holdsWritten`). A
  second fill counts a box HireLoop AI wrote in as done, so without this an
  unread answer could have been submitted.
- `AI_AUTOFILL_CAP` is still 10 answers a day for the local model, which two or
  three long forms now use up. An own API key has no limit.

Not tried: a real form with a real key, Ollama or Claude.
