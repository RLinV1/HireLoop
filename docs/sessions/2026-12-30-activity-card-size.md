# Activity card size (2026-12-30)

Raymond said Home's Activity card was too small and oddly spaced.

- **Changed:** the grid shows the recent weeks that fit at about 14 pixels each (`weeksThatFit`, `recentWeeks`), not always 53. The numbers sit in tiles that take the card's spare height.
- **Why not the whole year:** in the side column a year leaves about 5 pixels for a day. The numbers still cover the year.
- **Checked:** the real card in headless Chrome at 272, 336 and 800 pixels wide, 2D and 3D, light and dark. Home's frame still fits 1280 by 800, with loading placeholders in the other cards.
- **Left:** nothing. Not seen on a running stack with real data.
