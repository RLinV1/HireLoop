# Swipe from the logo (2026-12-25)

- **What:** a mouse drag that started on the company logo did not swipe the
  card on the website's Swipe page. The browser dragged the logo image and
  sent `pointercancel`. The card now prevents that native drag.
- **How it was found:** the website tour's swipe scenario (#409), then a small
  page in Chromium: two moves and a cancel without the fix, every move and a
  release with it.
- **Apps:** Android and iPhone draw their own deck and never had it. Windows
  and Mac show the website, so they get the fix with it.
- **Left:** the test that covers it in the real app is in #409.
