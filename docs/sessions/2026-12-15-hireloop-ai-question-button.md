# 2026-12-15: Autofill with HireLoop AI button

**What changed.** After a fill, each empty written question on the page has an
**Autofill with HireLoop AI** button in its top right corner
(`extension/src/content/question-button.js`). One press drafts that answer into
the box. The side panel lost Ask Claude, Draft answer, Insert into form, Track
this application and Possible connections. **View** opens the resume file itself
(`extension/src/popup/resume-view.js`).

**Decisions.**

- The button is on the page because the answer belongs in its box. It is the
  one approved exception to "never a card drawn over the page".
- Nothing is drafted before a press. Drafting on its own spent the daily limit
  on answers nobody asked for.
- No button on a question that checks for a bot. The applicant answers those.
- The model is called "HireLoop AI". Real names stay where the person must know
  the service.

**Checked.** Unit tests, both browser suites, and live Lever and Ashby forms
with a made-up applicant and a local model. Nothing was submitted. On a CPU,
qwen3.5:4b takes about a minute per answer.

**Left.** Possible connections in the web app, and saving a form's answers while
it is in progress, come in their own pull requests.
