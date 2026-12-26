# Fold long messages on the Admin page

- Waitlist and Feedback messages show one line, with Show Full Message when there is more (`admin/long-text.tsx`). Raymond asked for this so a long message doesn't take too much space.
- The button shows only when the text is really cut, measured in the browser, so it follows the window's width.
- Nothing left open.
