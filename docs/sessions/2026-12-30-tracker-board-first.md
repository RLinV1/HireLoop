# 2026-12-30: The Tracker opens on the board

- **Done:** Board View is the default; cards show whole titles; a card or a whole column can be selected; Delete works at every stage.
- **Decided (Raymond):** the board first, delete on the board, one press to select a column. Home's stage links and "no resume recorded" keep opening the list, since only the list can select a missing resume.
- **Decided:** Delete asks first and has no Undo, because the events and answers are deleted with the application. A deleted job that was applied to is kept as skipped, or Auto Apply could match it and apply twice.
- **Found:** two Meow jobs showed as "Software Engineer" because the extension keeps only the part of a page title before the first dash. That fix is its own pull request.
- **Not tested here:** the API route's database tests need Docker, so they run in CI.
