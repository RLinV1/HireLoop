# 2026-12-30: Location read as filled while the box was empty

- **Reported by Raymond:** the review said Location was filled with "New York, NY, USA", but the box was empty and required.
- **Cause in the code:** the fill pressed an option and never looked at the box again. A text box was retyped twice, then still called filled if the page emptied it once more.
- **Done:** each filled box is read again at the end. A dropped list answer is picked once more; a box that stays empty needs the person (`checkDropped` in `extension/src/content/fill.js`).
- **Left:** tested on made-up pages that drop the answer, not on the page Raymond saw. Why that page drops it is unknown. If its Location box still ends up empty, get the posting's link and look at its script.
