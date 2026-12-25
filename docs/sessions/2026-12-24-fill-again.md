# 2026-12-24: Fill again keeps answers, one form in the panel

Raymond saw both on T-Rex Solutions' careers page, which embeds Greenhouse.

- `fillOne` sent every required question with no matching saved fact to Needs
  you without looking at whether it was filled. It now keeps the answer.
- An answer already there at first sight is marked `preset`, and Submit for Me
  leaves such a form to the applicant: the page may have picked it.
- `applyLink.ownForm`: the page's own form is ignored beside an embedded
  application. The panel's form menu ("Main page", "Embedded form 1") is gone.
- `canSubmit` of undefined: Chrome ran the old service worker with new files
  from disk. Reloading the extension fixes it; no code change.

The review found that keeping an optional setting the page picked ("Results
per page: 25") made a posting page look like a finished form, so Submit for Me
could press its button. Only required questions and consent boxes are kept
that way now. Also fixed: a required answer that appears mid-fill counts as
the page's own, a hiring system's hidden frame no longer hides the page's
form, and a list on "- Select -" is unanswered whatever its value.
