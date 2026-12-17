## 1. Workday lists and dates

- [x] 1.1 Drop "checked" and "not checked" from Workday's option names and click the option's own text (`extension/src/content/workday.js`)
- [x] 1.2 Type every part of a Workday date, then leave only the last box
- [x] 1.3 Try a major's exact name, then "Computer and Information Science(s)", then a close match (`extension/src/content/options.js`)
- [x] 1.4 Set Phone Device Type to Mobile when a phone is saved, marked to check

## 2. Uploads, names and answers

- [x] 2.1 Count a resume as attached once the page shows its name, and never upload a shown file twice (`attach` in `extension/src/content/fill.js`)
- [x] 2.2 Name a "Select One Required" list, and a checkbox set, by its legend (`extension/src/content/scan.js`)
- [x] 2.3 Answer 18 or older with Yes when nothing is saved, marked to check
- [x] 2.4 Answer "I do not need any sponsorship" and "I do need sponsorship" from the saved answer
- [x] 2.5 Leave header menus out of the fields, and keep an optional checkbox out of Needs you
- [x] 2.6 Treat a chosen react-select value as filled, so Fill again leaves it

## 3. Tests and docs

- [x] 3.1 Tests in `extension/test/fill.test.js`, `options.test.js` and `workday.test.js`, with `extension/test/fixtures/workday-apply.html` and `workday-questions.html`
- [x] 3.2 Run `npm test` (366 pass) and `npm run lint` in `extension/`
- [x] 3.3 Update `extension/README.md` and add the session note in `docs/sessions/`
