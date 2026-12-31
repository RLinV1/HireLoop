# Answers by site (2026-12-30)

- My Profile > Application Answers has a By Site part (`SITE_QUESTIONS` in `frontend/src/lib/autofill-answers.ts`). Workday's two switches moved there from the extension's Settings: `workday_never_worked_here` and `workday_fill_skills` in the JSON answer bank, so no migration.
- Decision: Raymond asked for these questions to be set in HireLoop, for each site. Another site is one more entry in `SITE_QUESTIONS`, its keys in the answers schema, and the code in the extension that uses them.
- Decision: both stay on until the user picks No. A switch turned off in an older extension still counts until an answer is saved (`doesForSite` in `extension/src/content/profile.js`).
- The review panel shows an Edit link beside each answer to a question (`EDIT_AT` in `profile.js`). `extension/test/panel.test.js` checks that each link names a row the website has.
- Answer Written Questions, Replace What the Site Filled In and Tick Agreement Boxes stay in the extension's Settings: they say how HireLoop fills, not what the answer is.

Left: only Workday has answers of its own. Other sites still leave "Have you worked here before?" for the user.
