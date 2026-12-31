## Why

Cmd+F or Ctrl+F did nothing on long pages such as Jobs or a resume, because Electron has no find bar.

## What Changes

- Edit > Find (Cmd+F or Ctrl+F) opens a small bar above the website with a text box, the match count, Previous, Next and Done.
- Enter goes to the next match, Shift+Enter to the previous one, and Escape closes the bar.

## Impact

The desktop app only. The Edit menu is now written out in place of Electron's ready-made one, with the same entries.
