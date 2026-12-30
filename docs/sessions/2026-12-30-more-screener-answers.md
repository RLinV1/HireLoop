# More screening answers (2026-12-30)

- The extension never read My Profile's Screener Facts. It now fills those questions from them (`SCREENERS` in `extension/src/content/matcher.js`, `fillScreener` in `fill.js`).
- New facts: `involuntary_discharge`, `outside_work`, `criminal_record`. Stored in the JSON answer bank, so no migration.
- Decision: never a default. A saved Yes is marked to check, and a criminal record Yes is left to the person, because the form usually asks for details.
- Decision: arrests and pending charges are not convictions, so those questions stay with the person.
- "Not Specified" counts as declining. With no way to decline, the panel says so and picks nothing.
- "Are you at least 18?" was already matched. A test shows a list that opens after two seconds was left empty; it now waits longer. Not confirmed as the cause on the live M&T page. A live deploy ran at the same time (18:27 to 18:34 UTC).

Left: try it on a real Workday questionnaire. People who pressed None of These Apply before must press it again for the three new facts.
