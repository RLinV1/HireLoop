# Finish-your-profile reminder on Home (2026-12-30)

- Home shows a reminder while the profile misses a phone, a location, a link, work authorization or visa sponsorship (`frontend/src/app/(seeker)/home/unfinished.ts`). The profile card says Unfinished with a count. Raymond asked for both.
- Decision: a banner, not a pop-up. It shares the range switch's row, so on a computer it adds almost no height, and it takes the follow-up suggestion's place until it is gone.
- Decision: only what nearly every application asks counts. Counting optional answers would leave most people unfinished forever.
- Decision: the choice to hide it is a cookie, not a column, so there is no migration. The limit: it is kept for each browser, for at most 400 days, so another browser or the desktop app shows the reminder once more.

Left: a resume is not counted, since it lives in Documents.
