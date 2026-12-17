## Why

Real application forms drew some questions in ways the scan did not read. A drop-down drawn as a plain box was not a field at all. A group of checkboxes with a different name on each box was read as separate boxes with no question. A list whose only name is "Select" or "Search" had no question. Month, day and year boxes had no question above them.

## What Changes

- The scan reads a drop-down drawn as a plain box (`role="combobox"` with no input inside) as a list, like a button with `aria-haspopup="listbox"`.
- Checkboxes inside one `fieldset` or `role="group"` are one question, named by the group, whatever name each box has.
- A list or box named only "Select", "Search" or "Choose" takes the question above it as its name.
- Month, day and year boxes that sit together carry the question above them (`asks`).

## Impact

- `extension/src/content/scan.js` and the new `extension/test/scan.test.js`.
- More fields reach the matcher with a real question, so fewer are skipped or mislabelled. Matching and filling are unchanged.
