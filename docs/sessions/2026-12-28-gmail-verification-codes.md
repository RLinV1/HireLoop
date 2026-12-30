# Verification codes from Gmail

- **Asked:** when a site emails a code while an account is created, fetch it from the user's own Gmail and fill it. Read Gmail only for that, or when the user presses an icon.
- **Done:** a switch, **Fill Verification Codes From Gmail** (Settings > Notifications, off by default, not on the live site). After HireLoop fills a Create Account form, the extension fills the code the site emails. An envelope in the panel's top bar checks the last 15 minutes once for each press. Verify is pressed only in Auto Apply's own tabs. The privacy policies, Terms, store listing and docs say when Gmail is read.
- **Migration:** `c38b462b2e0d` adds `gmail_connections.read_codes`, default false. It has not been applied to any database here.

**Decided:**

- **The server reads Gmail through Google sign-in**, as suggested stage changes do. Not an app password: it opens the whole account. Not an MCP connector: HireLoop would need the same Google permission, and it cannot wake the user's own Claude when a code box appears.
- **One code for each sign-up, in one window of 2 minutes.** Otherwise a page that reloads after refusing a code would get the same code again, in a loop. A late or resent code is left to the envelope.
- **Same hostname only**, with no list of related domains. A sign-up that moves to another host is left to the envelope.
- **Two sign-ups on one hiring system within 15 minutes: no code is typed**, even at one company. The systems send from the same address, so one company's code could land on the other's page. The system is the last two labels of the host name, so an unlisted system such as Oracle counts too. The worker remembers sign-ups in `codeSignUps`, even after a tab closes, and the envelope shows the code to copy.
- **Off means no request.** `/autofill/me` says whether the switch is on, off or not offered. Off, the extension waits for no code and a press of the envelope names the setting. Not offered, as on the live site, there is no envelope.
- **A wrong code typed is worse than none.** A code must be tied to words such as "verification code", or be alone on its line near them. Two senders or two codes give none.
- **A code in a page's address is taken out before the address is kept or sent** (`withoutCode` in `background.js`). Some sites send the code as `?verificationCode=...`, and it reached the tracker, session storage and the server. A bare `code=12345` goes only on a page about verifying, since a job link may use it as the job's number. Not covered: a code in the path, or under a name such as `pin` or `token`.
- **The 7-day line and Copy Setup Prompt** (Raymond asked for both). Google ends a Testing app's sign-in every 7 days, so the Gmail row says so on a self-hosted server. The prompt walks an AI tool through the Google setup, and shows only on a self-hosted server with no Google client. Nobody has tried the prompt yet.
- **Verify needs a form that asks for nothing but the code**, since a form with more may be a step of the application.

**Tested:** GitHub's backend tests with Postgres, the extension's tests, and the real extension in Chromium against practice pages and a stand-in server. The Settings card was drawn with test data. **Not tested:** a real Gmail and a real sign-up.

**Left:**

- Try it for real: on a self-hosted stack with a Google client, turn the switch on and create one account on a hiring site.
- Check the sender of that email against `MAIL_OF` in `backend/app/services/gmail_codes.py`. Its domains come from HireLoop's older lists. Nobody has confirmed that hiring systems send codes from them.
- Small gaps a user may notice: codes written "123 456" or with small letters are missed, and so are emails that say only "one-time password" or "OTP". A code box named like a phone or email check may be skipped. A form in an embedded frame is not watched again after a reload. The version number may wrap in the narrow panel.
- The store listing now answers yes to "Personal communications". Raymond copies that into the Chrome dashboard.
- `port-sync` found all four apps up to date. Raymond tries a real code from his own Gmail.

**Pick up:** the design is `docs/superpowers/specs/2026-12-28-gmail-verification-codes-design.md`. Where it differs from the code, the code is right. How it works today: `docs/email_tracker.md`, "Verification codes".

The Gmail card in Settings > Notifications was rebuilt as one list of rows after Raymond found it wordy and unlike the app. Suggest Stage Changes From Gmail is a switch now, and the details of what is read moved to the privacy page (`/privacy#gmail`).
