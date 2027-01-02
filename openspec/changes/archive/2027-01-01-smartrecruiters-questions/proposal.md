## Why

On SmartRecruiters' second step (City of New York) the panel said "Unlabelled field" four times, left the terms boxes unticked, and the job already said Ready to Submit after the first step. Raymond reported both (2027-01-01).

- The form's labels hold a `<slot>`; the words sit outside the field's shadow root, so the scanner read an empty label.
- Its list options and radio circles sit in other shadow roots than the box that opens them.
- Ready only meant "nothing is left on this page", also on a page that ends in Next.

## What Changes

- Labels, lists and circles are read through their slots.
- A box that says "you will declare that you read and understand the terms" counts as accepting the terms. One that certifies the answers are true stays the applicant's.
- A filled step that ends in Next, with no Submit, shows Needs You with "Press Next". Auto Apply's own Workday and Oracle steps are as before.
- On SmartRecruiters the next step fills by itself once the applicant presses Next.
