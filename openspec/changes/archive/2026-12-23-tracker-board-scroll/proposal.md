## Why

A mouse wheel over the Tracker board did nothing, so cards below the window could not be reached. The app stops scroll bounce with `overscroll-behavior: none` on every scroll box, and a box that scrolls only sideways then swallowed the wheel. The cards were also too tall: three filled a window.

## What Changes

- A wheel over a sideways scroller (the board, tables) scrolls the page.
- Board cards are about half as tall: the date and match share one line, and the stage menu shows on touch screens only.

## Impact

`frontend/src/shared-ui/base.css` and the Tracker board.
