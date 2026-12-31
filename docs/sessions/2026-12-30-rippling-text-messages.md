# Rippling's text message question (2026-12-30)

- Raymond saved No under Text Messages, but a Rippling form (Loop) left its required text message question empty.
- Cause: Rippling's radio inputs are `display: none` with no label, inside a visible `role="radio"` element that holds the words. `scan.js` skipped the group as hidden. Checked on the live form's page: a click on the hidden input does choose the answer.
- Fix: `drawnRadio` in `extension/src/content/scan.js`. A group counts as shown when its drawn buttons are, and `optionLabel` reads their words.
- Only radio buttons: no live form with checkboxes drawn this way has been checked.

Left: fill a live Rippling form with the new build.
