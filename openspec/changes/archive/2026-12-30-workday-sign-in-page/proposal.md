# Know the job on Workday's sign-in page

## Why

Workday can send a signed-out person to `/login?redirect=<the application>`. HireLoop read that address as it stands, so it did not know the job there. The panel offered Add to Tracker for a job already on HireLoop's list, and a fill started on that page did not go on after the sign-in.

## What Changes

- On a Workday `/login` page, HireLoop uses the job page it leads back to, on the same site only: to look the job up, to save it, and to go on filling after the sign-in.

## Impact

`extension/src/background.js` (`jobPage`). Site accounts and verification codes still use the page's own address.
