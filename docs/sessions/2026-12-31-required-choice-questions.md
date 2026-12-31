# 2026-12-31: Required Yes/No questions were called optional

- **Seen by Raymond:** Workday's "Have you previously worked for this organization?" has a red star, but the panel listed it under "Optional fields left blank".
- **Cause:** the star is hidden from screen readers. `scan.js` looked for a hidden star only on each choice's own label, never on the question.
- **Done:** `requiredGroup` in `extension/src/content/scan.js` reads the star and `aria-required` of the whole question, for radio buttons and checkboxes, and stops at another question's box.
- **Related:** #708 stops the automatic No for that question. The two changes are separate and can merge in any order.
- **Not checked:** a real Workday form. The tests use nine ways of marking a question, made by hand.
