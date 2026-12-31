# "Have you worked here before?" waits for a choice (2026-12-31)

Raymond never set this answer, yet a Workday fill answered No and the panel said "as set in HireLoop".

- **Cause:** `doesForSite` read "no answer saved" as on, and the panel used the same words for a default as for a choice. No other rule answers this question, and only Workday uses the setting.
- **Decision (Raymond's call):** this reverses the 2026-12-30 default ("both stay on until the user picks No") for this question only. Nothing is answered until the user picks Answer No on My Profile. Until then it is under Needs You, optional questions too, so Auto Apply stops there. Skills stay on until the user picks No.
- **The old panel switch** (`neverWorkedHere`) no longer counts. It was on by default, so it cannot show a choice. The skills switch turned off in an old panel still counts.
- **Wording:** the choices were Yes and No to `Answer No to "Have you worked here before?"`. Raymond had No saved and expected the question to be answered No, so they now read Answer No and Leave It for Me. The saved values did not change: `yes` is Answer No.
- M&T's "Have you previously done work for M&T ... as an independent contractor or temporary worker" is this same question, not a screener fact.

## Left

- A saved No cannot be told apart from someone who meant "I have not worked here". It stays Leave It for Me, and those users pick Answer No once.
- Extension 0.18 and 0.19 read only their own panel's switch, so they keep answering No by default until they update.
- The setting covers Workday only. Not tried on a real Workday form.
