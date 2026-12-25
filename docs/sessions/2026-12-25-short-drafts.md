# Extension: drafts that fit small boxes

Issue #354. `draftSize` (`extension/src/content/question-button.js`, moved from
`main.js`) adds "(Answer in at most 50 characters.)" to the question when the
box is small. The API's word limit still starts at 20: a character limit in the
question works with every server version and says more exactly what fits.
When a draft is cut anyway, the note under the box says so.

Left: not tried with a real model.
