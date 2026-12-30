# 2026-12-30: Ethnicity questions respect every saved answer

- **Done:** a "Select all that apply" hint kept with the boxes no longer hides the question above it (`groupLabel` in `scan.js`). A saved decline the form does not offer leaves an optional question blank and unmarked.
- **Decided by Raymond:** what to answer is each user's own choice, so the fill follows whatever they saved.
- **Kept:** Two or More Races with no such option stays with the user; HireLoop does not know which races to tick.
- **Learned:** the blank rule covers only questions whose options are all on the page. A drawn list that opens slowly can offer a decline the fill never reached, so it still needs the user (`form-safety.test.js`).
- **Left:** try the form in Raymond's screenshot again. Its page was not named, so the layouts tested are likely copies.
