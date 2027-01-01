# Fill uses the answers saved in HireLoop now (2026-12-31)

Raymond saw a long wait on a Workday page that was almost filled, and BROOKLYN stayed after he changed the city to Brooklyn on My Profile.

- **Old city, two causes.** Fill used answers kept for up to two minutes, and `sameAnswer` ignores capitals, so BROOKLYN counted as the same answer. A pressed Fill now asks for a fresh copy (`runOnce` in `main.js`), and `siteAnswer` treats other capitals as different, but not in email or link boxes. `refillLost` still ignores capitals, or a site that writes in capitals by itself would be filled over and over.
- **Delay.** `pickInPrompt` searches with Enter, then waited up to four seconds for a new list. When Workday picks the match itself, no list comes. It now stops when the answer is in the box. On the mock page that took 4.7 seconds before.
- **Decision (Raymond's call):** HireLoop is the source of truth for the extension.

## Left

- That Workday picks a match by itself is read from the mock page, not seen on the real M&T form. If the wait is still there, look at `refillLost` (1.2 seconds) next.
- It reaches people with the next extension version.
