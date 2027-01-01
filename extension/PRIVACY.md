# HireLoop extension privacy policy

Last updated: 2027-01-01

The HireLoop Chrome extension ("the extension") fills job application forms
with data from the HireLoop server you connect to. That is the live site,
gethireloop.me, which HireLoop's authors run, unless you set the address of your
own self-hosted server in Settings. "Your server" below means the one you
connected to. On the live site, your data is stored there under
https://gethireloop.me/privacy. With your own server, HireLoop's authors
receive nothing.

## What the extension handles

| Data | Where it comes from | Where it goes |
| --- | --- | --- |
| Your server's address | The live site's, or the one you type in Settings | Saved in the extension's local storage on your computer |
| Your HireLoop email and password | You type them in the side panel | Sent only to your server to sign in. The password is never saved. |
| Sign-in tokens | Your server | The short-lived token is kept in memory (session storage) and is cleared when the browser closes. The refresh token is kept in the extension's own storage on your computer, which web pages cannot read. |
| Which jobs Auto Apply pressed Submit for and no site confirmed yet | Auto Apply, when it presses Submit | Nowhere. Job ids only, saved in the extension's local storage on your computer, so the same job is never submitted twice. |
| Your profile, application answers, experience and resume | Your server | Held in memory while you fill a form, then dropped |
| The form on the page you choose to fill (field labels, the written questions) | The page, after you click **Fill** or press the shortcut, or in a tab Auto Apply opens | Read in your browser. When you fill a page, its empty written questions go to your server to be drafted. With **Answer Written Questions Automatically** off in Settings, a question goes only when you press **Autofill with HireLoop AI** in its box. |
| The address and title of the open page | The page in front, only while HireLoop's panel is open there and the address is on a known hiring system or looks like a job | Sent to your server, which looks for that job in HireLoop, picks a resume and works out the ATS score. This happens without a press. After a fill, the job's text goes too, for the score. |
| The address of a job page on a known hiring system | Any tab that opens one while you are signed in, without a press and with the panel closed too | Sent to your server, which answers whether you already applied to that job. An address with one path part and no query, such as a company's list of jobs, is not sent. |
| Your saved cover letters | Your server | The letter for the job you are filling is read, put into the form or attached as a file, then dropped. When you press **Write a cover letter**, the page's job text, company and title go to your server to write it. |
| The job you started or submitted (page address, company, title) | The page you filled, when you press Fill, and when the application is submitted, by you or by Submit for me | The address, company and title go to your server, which adds the job to your tracker as In Progress, then Applied. |
| The job you save with **Add to Tracker** (page address, company, title, the job's text on the page) | The open page, only when you press the button | Sent to your server, which keeps it on your Tracker for you only. |
| Your answers to the form's questions, and whether the page says the application went in | The form, after you press Fill and as you type, and the page's text after you submit | The page's text is read in your browser only. The questions and your answers are saved to your server only, a few seconds after you stop typing, so you don't lose them if you never press Submit. They show in HireLoop, and the typed ones go back into the form's empty boxes when you press Fill on it again. Once the site confirms your submit, the final answers replace them, with which resume and cover letter the form took. They go to no one else. There is no switch for this. It stops when you sign out or press **Forget server**. |
| The resume file you press **View** on | Your server | Read with the extension's own sign-in and opened in a tab or downloaded, then dropped. |
| Job-site account passwords | Your server, which makes and stores them encrypted | Filled only into that same site's sign-in or create-account form |
| Your notification email settings: the connected Gmail address or your server's sending address, whether emails are on, and why the last one failed | Your server, when you sign in, open the panel's Settings or come back to them | Shown in the panel's Settings, never saved by the extension. |
| A verification code a site emailed you, and that email's sender | Your server, which finds them in your own Gmail, only while **Fill Verification Codes From Gmail** is on (see below) | The code goes into the page's code box or is shown in the panel. The extension never saves it. The sender is shown in the panel and kept in memory (session storage) with that tab. |
| A verification link a site emailed you, and that email's sender | Your server, which finds them in your own Gmail, only when you press the envelope button and no code matched (see below) | Shown in the panel as the sender, the site it opens and a button. It opens in a new tab only when you press the button. The extension never saves it. |
| The address of a page that may need a code | With **Fill Verification Codes From Gmail** on: the page showing a code box after HireLoop filled its Create Account form, or the page in front when you press the envelope button | Sent to your server with the time to look from, to ask for the code. With the setting off, nothing is sent. If you turn it off while the extension is waiting for a code, or up to 2 minutes before a sign-up, a request can still reach your server, which refuses it and does not read Gmail. With the setting on, or when the extension can't read it, the extension keeps the site's host name and the times of the wait after it fills a Create Account form, in memory until you sign out or close the browser. Restarting the extension to update it writes them to this computer for a moment. |

## What it does not do

- It sends nothing to any third party. The only server it contacts is the one
  you connect to, with its website, and it contacts none until you press Connect.
  Each time the panel opens, it asks that website for the newest extension
  version. The request holds nothing about you.
- It has no analytics, tracking, ads or crash reporting.
- It reads a page's form only when you ask it to fill that page, or in the
  tabs Auto Apply opens from your own queue. With **Fill Verification Codes From
  Gmail** on, it also looks for a code box, for up to 15 minutes, in a tab where it
  filled a Create Account form, and when you press the envelope button and your
  server finds a matching code. On a job page of a known hiring system, it asks
  your server whether you already applied. With its panel open on a job page,
  it also uses that page's address and title, as the table says.
- It does not run code downloaded from the internet. All its code ships in
  the package.
- It does not sell or transfer your data, and does not use it for anything
  other than filling forms you choose to fill.
- Auto Apply runs only after you allow it on your HireLoop (Settings > Auto
  Apply), and you can turn it off there. It presses Submit for you only on a
  queued Auto Apply job, with **Submit for me** on (the same page, on by
  default), when nothing is left for you and the form has no CAPTCHA. That
  includes answers HireLoop AI wrote, and you have not read them. Turn it off
  to press every Submit yourself.
- In the tabs Auto Apply opens, it presses a job site's Create Account button
  on a form it filled from the account saved on your server, once for each
  saved account, and presses Sign In once on a form it filled from that
  account. On a page you fill yourself, it does the same with **Create
  Accounts and Sign In for Me** on (the side panel's Settings, on by default).
  Turn it off there to press both yourself.

- With **Tick Agreement Boxes for Me** on (the side panel's Settings, on by
  default), it ticks the terms, privacy-policy and data-processing boxes on the
  forms it fills, required agreements, and consent to messages about your
  application, never marketing, and presses I Agree on a site's own privacy or
  terms notice. Turn it off to do both yourself. Your server keeps the list on
  that application.
- It presses a site's Verify button (it may say Confirm, Continue or Submit
  Code) on a verification code it filled only in a
  tab Auto Apply opened, once for each tab and site, with **Submit for me** on, on a form that asks for nothing but the code.
- From the answers on a form, it never collects passwords, one-time or
  verification codes, government or tax ids, birth dates, bank, card or other payment fields, CAPTCHA or hidden
  fields, the contents of files you attach (only the file name), or the
  voluntary self-identification questions (gender, race, ethnicity, veteran
  and disability status). A question it is unsure about is left out.
- It shows no Possible connections. Those appear in the HireLoop web app
  only, and nothing about the people goes through the extension.

If your server is set to use an AI model (a local Ollama model, your own
Claude or ChatGPT through HireLoop's MCP server, or your own Anthropic or
OpenAI API key), drafting an answer sends the question and the relevant parts
of your profile to that model. With your own API key, the server sends them to
that provider under your account; the key itself stays encrypted on the
server and never reaches the extension. That happens on your
server under your settings, not in the extension. The
extension calls this model "HireLoop AI". It drafts a
form's empty written questions when you fill the page. Turn off **Answer
Written Questions Automatically** in the side panel's Settings and it drafts
only when you press **Autofill with HireLoop AI** in a question's box.

## Verification codes from Gmail

The extension never connects to Gmail. Your server does, and only if you turn on
**Fill Verification Codes From Gmail** (Settings > Auto Apply on your
HireLoop, off by default) and sign in with Google. Where the
server does not offer it, the panel has no envelope button. The
extension asks your server whether the setting is on, which reads no email. Google
asks you to let HireLoop read your mail (`gmail.readonly`, read-only, your whole
mailbox). It asks to send mail (`gmail.send`) only on a self-hosted server where
you also get notification emails from your own Gmail. For codes, your server reads your mail at two times
only:

1. After HireLoop fills a Create Account form: in that tab, on the same host
   name, within 15 minutes, while the page shows a code box. It checks every 5
   seconds for at most 2 minutes and fills one code for each sign-up. It asks
   Gmail only for emails from that site or its hiring system that came since
   about a minute before the form was filled.
2. When you press the envelope button (**Check Gmail for a verification code**)
   in the panel: one check of the last 15 minutes. It opens up to 20 of the
   newest emails you received in that time, from any sender. It uses only one from
   that site, a known hiring system or a company on your tracker.

The extension types only a code whose email matches the page. When you press the envelope,
it can also show you a code from another hiring system or a company on your
tracker, for you to copy. It shows you a matching code the same way when it could
not fill the box. If there is no code, but the page's own site emailed you a verification
link, it shows you the sender, the site the link opens and a button. Your server never
opens the link, and the extension opens it only when you press the button. The link is
kept in the panel's memory only, until the page or tab changes, you sign out or you
close the panel. Your server sends the
extension the code or the link, the sender and the time, never the email's subject or text. It
does not store or log the code, the link, the subject or the text, and sends none of it to an
AI model.

Turn the setting off to stop this. **Disconnect** there also takes back Google's
permission. Suggested stage changes from Gmail are a separate setting of your
server and do not go through the extension.

## Your control

- **Sign out** in the side panel ends the session and deletes the saved token.
- **Site access:** installing the extension lets it read and change https
  sites, because it fills applications on many sites. It sends nothing about a
  page that is not a job or an application, unless you press the envelope button
  there with the setting on, which sends that page's address to your server. Limit it in Chrome:
  `chrome://extensions` > HireLoop > Details > Site access.
- **Forget server** removes the saved address and any permission the
  extension asked you for to reach a server on plain http.
- Removing the extension deletes everything it stored in the browser.
- Data on your server is yours. Delete it there, or on the live site by
  deleting your account.

## Limited Use

The extension's use of information follows the Chrome Web Store User Data
Policy, including its Limited Use requirements.

## Contact

Open an issue at https://github.com/RLinV1/HireLoop/issues.
