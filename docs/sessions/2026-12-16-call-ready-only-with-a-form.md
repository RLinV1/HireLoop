# 2026-12-16: Ready only when a form is open

Branch `fix/ready-only-with-a-form`.

## What changed

- `countLeft` in `extension/src/content/fill.js`: a filled field whose key
  is one of the page's own pickers (`languages`, `country`, `location`,
  `city`, `state`) no longer counts as touching a form. A page with only
  those answered holds no application, so a tab on filling shows Needs you.
  Before, a TikTok job description was marked Ready because of the language
  picker in its footer. A picker next to a real field, such as a first
  name, or next to a required box left empty, still counts.
- A first step whose filled fields are only email, phone and phone country,
  with an email among them, is a sign-in step (`account: true`), so it is
  never Ready. Before, only an email-only step counted (iCIMS).
- `formUrl` in `extension/src/queue.js` opens a TikTok posting
  (`lifeattiktok.com/search/<id>`) on `/resume/<id>/apply`. That page asks
  the applicant to sign in to TikTok. The extension never signs in.
- Tests: two `countLeft` tests in `extension/test/fill.test.js` and one
  `formUrl` test in `extension/test/queue.test.js`.

## Checked live

Two TikTok and three iCIMS postings. All five now show Needs you.

## For the next person

- Auto Apply takes only the hiring systems in
  `backend/app/auto_apply/hosts.py`, and pages with `?gh_jid=`. That is by
  design. It refused 39 of 45 sampled company career sites. Do not read that
  as a fault.
- Waymo's form waits for the site's own bot check.

## Left

- A site with its own application page is one more entry in `FORM_PAGES`.

## Pick up

`npm test` and `npm run lint` in `extension/`.
