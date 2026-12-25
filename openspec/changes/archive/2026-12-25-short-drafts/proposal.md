## Why

A small box asked for a 20-word draft even when it holds 50 characters, so the draft was cut, and nothing said so (#354).

## What Changes

- The draft request tells the writer how many characters the box takes when that is less than its usual length.
- When a draft still had to be cut, the note under the box says it was shortened to fit.

## Impact

- `extension/` only. The server and its 20-word minimum are unchanged, so older servers work too.
