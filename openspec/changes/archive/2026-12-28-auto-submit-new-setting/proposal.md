# Auto Apply uses a new Submit setting at once, and says why it didn't submit

## Why

Raymond turned on Submit Without Review, pressed Auto Apply again, and nothing was submitted. Three things were behind it. Tabs already open kept the setting they were filled with. The extension could read a copy of the settings up to two minutes old. And a form with a reCAPTCHA, which many Ashby and Greenhouse forms carry as a small badge, is left to the person without a word about it.

## What Changes

- The Submit settings are read fresh for each form.
- Pressing Auto Apply after changing them fills the open tabs again under the new choice. Picking open jobs in Up Next and pressing Auto Apply fills those again.
- A Ready tab whose Submit is left to the person says why: a CAPTCHA, answers HireLoop AI wrote, or answers the page filled in by itself.
- A second fill of a page still knows which answers HireLoop AI wrote.

A form with a CAPTCHA is still never submitted for the person.

## Impact

The extension (`queue.js`, `main.js`, `background.js`) and the website's Up Next. No migration and no API change.
