# Text message answer (2026-12-30)

- My Profile > Application Answers has a Text Messages question, unset by default (`text_messages` in the JSON answer bank, so no migration). The extension fills it (`textsAnswer` in `extension/src/content/submit.js`, `answerTexts` in `fill.js`).
- Decision: with nothing saved, forms are handled as before. The new code runs only once there is an answer.
- Decision: a saved Yes counts even with Tick Agreement Boxes for Me off, because it is the person's own answer.
- Decision: a saved No leaves a required box to the person, and also a box the site had already ticked, so Auto Apply never submits it.
- Decision: a question that mixes texts with calls, email, terms or a background check never gets the saved answer, because a No could refuse the other part too.
- None of These Apply does not answer it.

Left: try it on a real form. A question with a box to type the answer in is not filled from it.
