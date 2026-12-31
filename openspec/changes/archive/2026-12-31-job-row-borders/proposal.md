## Why

After the first light mode fix the edges were still too faint, and each job on Home was a grey box with no edge at all. The profile card had gone from four facts to eleven, which was too many.

## What Changes

- Card edges and the lines inside cards are darker in light mode.
- Each job in Home's Top Matches has a border.
- Home's profile card shows email, phone, location, education, LinkedIn and experience only.
- The card's count of missing things links to the first one, since work authorization has no line of its own now.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `website-theme`: stronger light edges, and a border on each job row.
- `website-navigation`: what Home's profile card shows.

## Impact

`tokens.css`, Home's Top Matches and profile card, and the copy of the edge color in the Android, iPhone and desktop apps. No API change and no migration.
