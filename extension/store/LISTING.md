# Chrome Web Store listing and submission

Everything to paste into the Chrome Web Store developer dashboard
(https://chrome.google.com/webstore/devconsole), field by field. Graphics are
in `assets/` (see `README.md` here). The package is built with
`npm run package` in `extension/`.

## Before the first upload

1. Register a developer account at the dashboard. Google charges a one-time
   US$5 fee and asks you to verify an email.
2. Set the publisher's contact email under **Account**. The Store shows it on
   the listing.
3. Run `npm run package` in `extension/`. Upload
   `extension/dist/hireloop-extension-<version>.zip` with **New item**.
4. Fill the four tabs below, then **Submit for review**. Review usually takes
   a few days. A new version needs a higher `version` in both `manifest.json`
   and `package.json` (the package script checks that they match).

## Store listing tab

**Name** (from the manifest): HireLoop: Job Application Autofill

**Summary** (from the manifest, 132 characters at most):
Fills job applications from your HireLoop account. You review every field, and Auto Apply can submit forms it fills completely.

**Category:** Productivity → Tools (or Workflow & Planning)

**Language:** English

**Description:**

```
HireLoop fills job application forms for you, from the profile and resumes you keep in HireLoop. You stay in charge of every application.

HireLoop is a free, open-source job search app. Connect this extension to your account on gethireloop.me, or run HireLoop on your own computer and connect to that instead.

WHAT IT DOES
• Fills your name, contact details, links, work authorization, sponsorship and self-identification answers on Greenhouse, Lever, Ashby, Workday, SmartRecruiters and company application pages.
• Attaches the resume you pick for the job (a resume tailored for it, else your starred one).
• Adds an "Autofill with HireLoop AI" button to each empty written question ("Why do you want to work here?"). Filling the page drafts each answer from your saved experience into its box for you to read and edit. Turn that off in Settings to draft only when you press.
• Lists every required field your data does not answer under "Needs you". It never guesses.
• Creates and signs in to job-site accounts with a strong password your server makes and stores encrypted.
• Optional, off until you turn it on: fills the verification code a site emails you while it creates your account. Your server finds it in your Gmail, after you turn on Fill Verification Codes From Gmail and sign in with Google.
• Tracks the job as In Progress when you fill its form, and as Applied when the form is submitted, by you or by Submit for me, and the site confirms it. Your answers are saved to your HireLoop only as you fill in the form, so you can come back to it, and never passwords, emailed codes, ids, birth dates, payment fields or self-identification answers.
• Optional: let your own Claude write answers and cover letters through HireLoop's MCP server, save your own Anthropic or OpenAI API key on your server, or use a local Ollama model.

• Says when you open a job you already applied to, with the date, and links to it in your Tracker.

WHAT IT NEVER DOES
• Auto Apply never runs until you allow it. Outside Auto Apply it never presses Next or Submit. It presses Create Account or Sign In, once each, in Auto Apply's tabs, and on a page you fill yourself only with Create Accounts and Sign In for Me on. It presses the Verify button (it may say Confirm, Continue or Submit Code) on a code it filled only in Auto Apply's tabs, once per tab and site, with Submit for me on. Both settings are on until you turn them off.
• It never touches CAPTCHAs. It never saves an emailed code. Gmail is read for a code only while a page asks for one after HireLoop filled its Create Account form (for at most 2 minutes), or when you press the envelope button. Fill Verification Codes From Gmail is off until you turn it on. On a form it fills, it accepts terms, privacy and required agreements and consent to messages about your application, and lists each one. Turn that off in Settings. It leaves marketing and statements of fact to you.
• It talks to one server only: gethireloop.me, or your own server if you set one. No analytics, no tracking, no third parties.

YOU NEED
A HireLoop account at https://gethireloop.me (sign-up is by invite for now), or your own HireLoop server: https://github.com/RLinV1/HireLoop

HireLoop is open source under the MIT license.
```

**Graphic assets:** store icon `extension/icons/icon128.png`; screenshots
`assets/screenshot-1-1280x800.png` to `screenshot-4-1280x800.png`; small promo
tile `assets/promo-small-440x280.png`; marquee `assets/promo-marquee-1400x560.png`.

**Promo video:** optional, and only a YouTube link. The demo film is
`frontend/public/demo/hireloop-film.mp4`; the user uploads it.

**Official URL:** none. **Homepage URL:** https://gethireloop.me
**Support URL:** https://github.com/RLinV1/HireLoop/issues

## Privacy practices tab

**Single purpose:**

```
Fill job application forms with the user's own data from the user's HireLoop account, for the user to review and submit, or for Auto Apply to submit when the user's Submit for me setting allows.
```

**Permission justifications:**

| Permission | Justification to paste |
| --- | --- |
| `activeTab` | Gives the extension access to the job application tab only when the user clicks "Fill this page" or presses the shortcut, so it can read the form and fill it. It reads no page the user did not choose. |
| `scripting` | Injects the extension's own packaged form-filling script into the active tab after the user clicks "Fill this page" or presses the shortcut, into the tabs Auto Apply opens, or into a hiring system's page to show the HireLoop icon or to say the user already applied to that job. With Fill Verification Codes From Gmail on, it injects its packaged code-box script again when a tab where it filled a Create Account form loads a page in the next 15 minutes, and when the user presses the envelope button and a matching code is found. Registers one packaged script on the user's own web app address for Auto Apply. No remote code is injected. |
| `sidePanel` | Shows the extension's interface (connect, fill, review, resume pick, ATS score) in Chrome's side panel beside the job application. The user can choose to show the same page in a frame over the site's right edge instead; `popup.html` is the only web-accessible file, with `use_dynamic_url`. |
| `storage` | Saves the user's server address, email and settings (such as the AI answers switch) on this computer, and keeps the short-lived sign-in token, each tab's resume pick, Auto Apply's tab states, each tab's wait for a verification code and the recent sign-ups (site, times and the email's sender, never the code) in session storage, written to local storage for a moment when the extension restarts to update. |
| `tabGroups` | Names and colors the one tab group, "HireLoop", that Auto Apply puts the tabs it opens in. It reads and changes no other group. |
| Host permission (required, `https://*/*`) | Companies host job applications on their own sites and on many hiring systems, so the list of addresses cannot be known in advance. The extension fills the applications the user opens and the ones their own Auto Apply queue opens in tabs, and reaches the HireLoop server the user connected to. It sends nothing about a page that is not a job or an application, unless the user turned on Fill Verification Codes From Gmail and presses the envelope button there, which sends that page's address to the user's server to look for a verification code. Users can limit it with Chrome's Site access. |
| Host permission (optional, `http://*/*`) | Asked at run time, for one address, only when the user connects to a self-hosted server that runs on plain http, such as one on their own computer. "Forget server" removes it. |

**Remote code:** No, I am not using remote code. (All JavaScript ships in the
package; the CSP is `script-src 'self'`.)

**Data usage.** Tick the boxes marked yes and the first two, because the extension handles them, even
though it only passes them between the page and the user's own server:

- Personally identifiable information (name, email, address, phone)
- Authentication information (HireLoop password at sign-in; job-site passwords;
  a verification code or link from the user's own server)
- Personal communications: yes (the sender of the email that held a code or a
  verification link, and that code or link, from the user's own server; never the email's subject or text)
- Location: no (beyond the address the user saved on their profile, covered
  above)
- Web history: yes (the address of a job page on a known hiring system, to say
  whether the user already applied; the address and title of a job page open beside the panel,
  of the jobs the user tracks, and, with Fill Verification Codes From Gmail on, of a
  page that asks for a verification code or where the user presses the envelope
  button, go to the user's own server)
- User activity: no
- Website content: yes (the form fields and questions on the page the user
  fills, and, after that form's Submit is pressed, whether the page
  says the application went in)
- Health information: yes (it can fill the user's saved disability answer)
- Financial and payment information: no

Then certify all three statements: not sold to third parties, not used for
purposes unrelated to the single purpose, not used to decide credit.

**Privacy policy URL:**
https://github.com/RLinV1/HireLoop/blob/main/extension/PRIVACY.md

## Distribution tab

- **Visibility:** Public, or **Unlisted** if only people with the link
  should find it. Unlisted gets the same review.
- **Regions:** all.
- **Pricing:** free.

## Test instructions tab (for the reviewer)

Reviewers reject an extension they cannot try. Make a test account on the live
site for them, and type its email and password into the dashboard only. Never
commit them.

```
Test account for gethireloop.me: <email> / <password>
To test: click the HireLoop toolbar icon, press Connect, allow the permission Chrome asks for, and sign in with the test account. Then open any Greenhouse or Lever job application and click "Fill this page". Filling a page this way never submits the form. Only Auto Apply's Submit for me presses Submit, on jobs the user queued.
```

If a reviewer still says they cannot test it, a short screen recording of a
fill (unlisted YouTube link) in this field usually settles it.
