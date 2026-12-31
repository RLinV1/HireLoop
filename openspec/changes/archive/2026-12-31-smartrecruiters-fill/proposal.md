## Why

On SmartRecruiters' application form, Raymond's resume was not attached, his experience and education were not filled, and the Title list kept nothing. The panel also offered Add to Tracker for a job HireLoop already lists, and named the company "Oneclick Ui".

## What Changes

- The resume goes to the form's Resume box. The site's own autofill box is left alone.
- Each saved job and school is added as an entry, filled and kept with that entry's own Save button, which sends nothing.
- An entry with a missing part stays open for the user.
- The country code the page already holds is kept.
- The panel and the tracker use the posting's own address, read from the page, and the real company name.

## Impact

The Chrome extension only. No API change and no migration. The extension now presses Save on an experience or education entry on this one form.
