# Read long forms without freezing the page

## Why

Raymond saw the page lag on forms whose fields were all filled. Each reading of a form looked for every field's section heading by walking back over all the fields before it, so a form twice as long took four times the work. A fill reads the form several times, and autosave reads it after each edit.

## What Changes

- One reading remembers the headings it passed and each field's labels, and forgets them at the end.
- A 60-question form, all filled, in Chrome on Raymond's computer: one reading 137 to 38 ms, the fill's longest freeze 559 to 269 ms.

## Impact

- `extension/src/content/scan.js`. All 276 fields in the test pages read exactly as before.
