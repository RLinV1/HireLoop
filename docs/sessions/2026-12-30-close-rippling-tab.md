# A submitted Rippling tab stayed open

- **Asked:** a job in Chrome's HireLoop tab group should close by itself once submitted. A Rippling one stayed on its thank-you page.
- **Likely cause:** `closeApplied` in `extension/src/queue.js` wanted the exact address from the submit. A form that changes the part after the `?` never matched. It now compares the page and any job number in the address.
- **Not proven on the real page:** the screenshot fits this, but a deploy was also under way then, and a tab stays open on purpose when the server can't record the submit. The badge on the HireLoop icon shows `!` in that case.
- **If it happens again:** look at that badge first, then compare the tab's address before and after Submit.
