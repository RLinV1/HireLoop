## Why

Auto Apply takes Oracle jobs, but every one stopped on Oracle's first page. That page asks only for an email address and the terms. The extension filled both and then left Next unpressed, because moving a step on was built only for Workday. The tab showed Ready with the application not started.

Testing it in Chromium showed a second fault, on every hiring system. When HireLoop ticks a box, Chrome marks the box's input event as made by a person. The guard that stops a press while the person is typing then refused HireLoop's own Submit, so with Auto Apply allowed a form with a ticked box stayed Ready and was never sent.

## What Changes

- A box HireLoop ticks no longer counts as the person typing, so Auto Apply submits a form whose terms it just ticked.

- In Auto Apply's own tabs, with Auto Apply allowed and Submit for me on, the extension presses Next once on Oracle's email step when its email and terms are filled.
- The page after it is filled by itself. A page that asks for the emailed code shows Needs you, and the form after that code is filled too.
- Oracle's later steps keep their Next for the person, and so does a form the person filled with Fill.

## Impact

Extension only (`submit.js`, `main.js`, `fill.js`, `workday.js`). No API change, no migration, no new permission.
