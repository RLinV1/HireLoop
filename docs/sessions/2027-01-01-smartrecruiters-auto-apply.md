# SmartRecruiters: Auto Apply reaches the form and the fill works

Raymond reported that Auto Apply, and then Fill by hand, did nothing on a City of New York posting, after #681 was meant to fix it.

## Causes

- Auto Apply stopped on the posting page: its only apply link reads "I'm interested", which was never followed.
- The fill added jobs and schools first, so the contact boxes stayed empty for about 20 seconds.
- The code read `value` as a property of SmartRecruiters' custom elements. A content script runs in its own world and can't see it. #681 was checked with code run in the page's world, and its fixture set the property, so both hid the bug.

## Decisions

- "I'm interested" is followed only from `jobs.smartrecruiters.com` to its own `/oneclick-ui/` form. The general rule stays.
- Contact boxes first, entries after.
- Picks and dates are read from the `value` attribute.
- The resume is checked again after the entries: a refused upload leaves the file's name in the box, and only the site's dialog tells. That dialog opens about 13 ms after the upload ends, so the check waits up to a second for it. An upload still going after 15 seconds is marked too.

## Checked

On the real form in the built-in browser with made-up data: contact boxes, two jobs and a school in about 8 seconds, nothing submitted. The new code was run there without reading any custom element property. The real extension under automation got the site's bot check, so the full Auto Apply run on the real site is still to be seen.

## Left

- After a refused upload, if the person closes the site's message but leaves the file there, a second Fill sees its name and calls it kept.
- City is typed but not picked from its list, and is marked to check. It is optional on this form.
- The steps after Next are not tried. Submit for me never presses Next, so the person finishes these forms.
