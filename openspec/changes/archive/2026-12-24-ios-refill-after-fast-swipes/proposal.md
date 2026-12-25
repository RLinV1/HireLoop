## Why

On the iPhone, someone who swiped faster than the server answered could see "seen every match" while the server had more (issue #300). Android fixed this in #297.

## What Changes

- The deck counts the swipes started and landed, and ends the matches only when none was on its way during the read.
- A refill asked for while another one filled the deck reads nothing.
- A new deck (Date Posted, Filters) waits for the swipes on their way, as on Android.

## Impact

- `ios/HireLoopCore` only. No API change.
