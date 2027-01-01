## Why
On AAA's Workday site the Create Account form has the box "I consent to creating an account." Workday does not mark it required. HireLoop ticked an unknown consent box only when it was marked required, so it left this one. It then pressed Create Account anyway, and the site answered "Please check the box to continue". HireLoop presses only once for each account, so it never tried again.

## What Changes
- A box that only consents to creating the account is ticked, marked required or not.
- Workday's own account consent box counts as required, whatever its words.
- Create Account is not pressed while such a box is unticked.

## Impact
`extension/src/content/submit.js`. Marketing, refusals and statements of fact are still never ticked.
