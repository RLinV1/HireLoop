# Account consent boxes (2027-01-01)

- Raymond's fill on AAA's Workday site stopped at Create Account with "Please check the box to continue". The box, "I consent to creating an account.", has no required mark in the page (read on the live form, nothing typed or sent).
- `agreementBox` in `submit.js` now accepts a box that only consents to an account, and treats Workday's `createAccountCheckbox` as required.
- `createBlocked` used to look only for terms boxes, so it pressed with this one unticked and spent the single press for that account. It now waits for any agreement box that Fill would tick.
- The one press for each account stays (Raymond's rule). A site where the press was already spent needs Create Account pressed by hand once.
- Left: the fix was tested on a copy of the form, not by creating an account on AAA's site.
