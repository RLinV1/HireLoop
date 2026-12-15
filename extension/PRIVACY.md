# HireLoop extension privacy policy

Last updated: 2026-12-15

The HireLoop Chrome extension ("the extension") fills job application forms
with data from **your own HireLoop server**. HireLoop is self-hosted and open
source. The people who make the extension run no server, collect no data and
never see yours.

## What the extension handles

| Data | Where it comes from | Where it goes |
| --- | --- | --- |
| Your server's address | You type it in the side panel | Saved in the extension's local storage on your computer |
| Your HireLoop email and password | You type them in the side panel | Sent only to your server to sign in. The password is never saved. |
| Sign-in tokens | Your server | The short-lived token is kept in memory (session storage) and is cleared when the browser closes. The refresh token is kept in the extension's own storage on your computer, which web pages cannot read. |
| Your profile, application answers, experience and resume | Your server | Held in memory while you fill a form, then dropped |
| The form on the page you choose to fill (field labels, the written questions) | The page, only after you click **Fill this page** or press the shortcut | Read in your browser. Written questions sent for a draft (by you, or by auto-draft when your AI model is running) go to your server. |
| Your saved cover letters | Your server | The letter for the job you are filling is read, put into the form or attached as a file, then dropped. When you press **Write a cover letter**, the page's job text, company and title go to your server to write it. |
| The job you submitted (page address, company, title) and whether the page says the application went in | The page you filled, after you press its Submit yourself | The page's text is read in your browser only. The address, company and title go to your server, which adds the job to your tracker as Applied. Turn it off in the side panel. |
| The job on the page (address, company, title, its text) for **Possible connections** | The page, only when you open that section | Sent to your server, which finds the people the posting names and builds people searches. Nothing is stored. A search opens only when you click it, in a new tab. A drafted note shows in the side panel for you to copy; the extension never sends it. **Search the web for people**, only when your server has a web search model set and you press it, sends the company, the job title and your school names to that model's provider, which searches the web. The people found are shown once and not stored. |
| Job-site account passwords | Your server, which makes and stores them encrypted | Filled only into that same site's sign-in or create-account form |

## What it does not do

- It sends nothing to the extension's authors or to any third party. The only
  host it contacts is the server address you set.
- It has no analytics, tracking, ads or crash reporting.
- It reads a page only when you ask it to fill or score that page, or, once
  you turn on Auto Apply, in the tabs it opens from your own queue.
- It does not run code downloaded from the internet. All its code ships in
  the package.
- It does not sell or transfer your data, and does not use it for anything
  other than filling forms you choose to fill.
- It never presses Submit for you.

If your server is set to use an AI model (a local Ollama model, your own
Claude through HireLoop's MCP server, or your own Anthropic or
OpenAI API key), drafting an answer sends the question and the relevant parts
of your profile to that model. With your own API key, the server sends them to
that provider under your account; the key itself stays encrypted on the
server and never reaches the extension. That happens on your
server under your settings, not in the extension. With a model running, the
extension drafts written questions on its own after you fill a page; turn
this off with the side panel's "Answer job questions with AI" switch.

## Your control

- **Sign out** in the side panel ends the session and deletes the saved token.
- **Forget server** removes the saved address and every site permission
  the extension holds: your server's, your web app's and Auto Apply's
  permission for job sites.
- Removing the extension deletes everything it stored in the browser.
- Data on your server is yours. Delete it there.

## Limited Use

The extension's use of information follows the Chrome Web Store User Data
Policy, including its Limited Use requirements.

## Contact

Open an issue at https://github.com/RLinV1/HireLoop/issues.
