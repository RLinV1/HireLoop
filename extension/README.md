# HireLoop extension

A Manifest V3 Chrome extension that fills job application forms from the
data you saved in **your own HireLoop server**: your profile, contact details
and links, your Application answers (work authorization, sponsorship, EEO
self-identification), your experience bank and your starred resume.

You stay in charge of every application.

- It fills only empty fields, and only with facts you saved. A field your data
  does not answer stays blank and is listed under **Needs you**. Two
  exceptions: with no saved answer, "How did you hear about us?" gets
  LinkedIn (change it on your profile; a list without your answer gets a job
  board, social media, the company website or Other, in that order, never a
  referral, and the **Details** list that opens beside it is filled too, both
  marked for you to check), and a list that lacks your school,
  degree, major, location or graduation date gets its closest option, marked
  for you to check. Two facts are worked out from saved ones and marked for
  you to check: with no middle name saved, a full name of three or more
  words gives the words between your first and last names to a Middle Name
  or Middle Initial box; and a separate country code box gets the phone
  country saved on your profile, else the code your phone number is written
  with (`+44 ...`), else your saved country's (a saved one is not marked).
  A country code list you search is searched by the country's name first.
  Beside a country code box that holds your code (filled, or already set by the page), the phone box gets your
  number without it (`20 7946 0958`), so the code isn't sent twice.
  "Where will you be working from?" gets the Work Location saved on your
  profile, else your home location, marked for you to check.
  Work authorization, sponsorship and self-identification answers are never
  guessed.
- A box gets your fact only in a form it can hold: a Middle Initial box gets
  one letter, and a box with a character limit gets a shorter form of the
  same fact (your phone's digits, a link without `https://`, a ZIP without
  its +4) or, when none fits, nothing, listed for you with the box's limit
  ("This box takes at most 4 characters"). A drafted answer longer than its
  box's limit is cut at its last whole sentence that fits, and the note
  under the box says so. A small box asks for a draft of its size.
- Written questions ("Why do you want to work here?") get an **Autofill with
  HireLoop AI** button inside the top right corner of their empty box, after
  a fill, and drafts an answer from your saved experience into each one for
  you to edit. Turn off **Answer Written Questions Automatically** in
  Settings and nothing is drafted until you press a button. A box with
  text never gets one, and neither do cover letter fields or questions that
  check for a bot (CAPTCHA-like puzzles, "prove you are not a bot"): those
  are yours. "HireLoop AI" is the model your server uses: your own API key,
  Local AI, or your own Claude.
- It **never presses** Next, except on Workday in Auto Apply's tabs (below). It presses Create Account and
  Sign In only in Auto Apply's tabs or for **Create Accounts and Sign In for Me** (below), and Submit only for Auto Apply's
  **Submit for me** (below). It never touches
  CAPTCHAs. It fills an emailed code, and presses Verify in Auto Apply's tabs and on Oracle's code step, only with
  **Fill Verification Codes From Gmail** on (below). With **Tick Agreement Boxes for Me** (Settings, on by default) it ticks required
  agreements and boxes that allow messages about your application, answers Yes to
  an agreement asked as a list, and ticks a box that only accepts the
  site's terms, its privacy policy or the processing of your data, on a Create
  Account or Sign In form too, and shows it in the review to untick. A box you
  untick stays unticked on that page. A box that refuses something (do not,
  opt out, decline), signs you up for messages or says something about your
  past (never worked for, convicted) is left for you, as is a very long one. A bare "I agree" is ticked only when the
  words around it, or the question above it, are about terms, privacy or the site's own
  policy. A nondisclosure agreement is ticked only when the form requires it (Raymond's call, 2027-01-01). An agreement to arbitrate, to use no AI, or that your answers are correct
  is left for you. Workday's terms boxes are known by their own names
  (`acceptTermsAndAgreements`, `agreementCheckbox`, `createAccountCheckbox`), and a
  sworn one is still left. It also presses
  **I Agree** on a privacy or terms notice the site opens over the page, once,
  and lists it (never a cookie banner, or a notice that asks or states anything
  else). It never ticks a box that states a fact
  about you (that your answers are true, that you can work here, your age,
  a background check, an EEO answer, a signature) or a marketing, SMS or
  "future roles" box. It never puts your
  details into someone else's fields (references, emergency contacts,
  referrers). A block about a reference or an emergency contact is found by
  its heading (References, Emergency Contact) or by a Relationship box, and is
  left blank. A job or school question a form repeats is filled once; the
  later ones are left for you.
- When a job site makes you **create an account** first (Workday, iCIMS,
  Taleo, SuccessFactors), it fills your email and a strong password your
  server makes and saves first. On that site's **sign-in** page it fills
  the saved one. See "Job site accounts and the Password Manager" below.
- It talks to **one server**: the live site (`gethireloop.me`) unless you set your
  own, and nothing until you press **Connect**.

It is written for this repository and shares no code with any other autofill
extension. The server side is `backend/app/routers/autofill.py`.

## Install (load unpacked)

1. Open `chrome://extensions` in Chrome or another Chromium browser (116 or
   newer).
2. Turn on **Developer mode**.
3. Choose **Load unpacked** and pick this `extension/` folder.
4. Pin the extension to the toolbar.

There is no build step. The extension is plain JavaScript.

## Update an unpacked install

After a `git pull`, Chrome still runs the old service worker, while each Fill
reads the new content scripts from disk. The two can disagree. The service
worker therefore keeps a fingerprint of its files (`manifest.json`, the worker
and what it imports, the content scripts and `page-panel.js`), taken when the
extension is installed or reloaded, and compares it with the disk:

- When a page finishes loading (at most once a minute) and the files changed,
  it restarts itself. It waits while an Auto Apply tab is open, a Submit is
  unconfirmed, a fill or a saved draft is under way, or a HireLoop panel is
  open.
- When you press Fill first, it fills nothing and shows **Restart HireLoop**.
  Press it, open the panel and press Fill again. The Auto Apply queue is kept.

To do it by hand, press the reload arrow on HireLoop in `chrome://extensions`.
Do that once for the update that first brings this check, because the old
worker does not have it. A Chrome Web Store install updates itself and skips
the check.

**When a newer release is out**, the panel says so under its top bar each time it
opens, with **Get the Update**, which opens your website's Set Up the Extension
page. It asks your own website (`GET /api/extension-version`), which asks GitHub
at most every 12 hours (`UPDATE_CHECK`, `../docs/releases.md`), so the extension
itself never contacts GitHub. It says nothing while **Restart HireLoop** shows, and
does not ask on a Chrome Web Store install.

**A Chrome Web Store install** is updated by Chrome. While the extension is in use Chrome
holds the update back, and the panel then says it is ready, with **Update Now**, which
restarts HireLoop on the new version (`onUpdateAvailable`, no request of its own). After
any update, either kind of install says once "HireLoop was updated to ...".

## Connect it to your server

1. For the live site, click the toolbar icon and press **Connect**.
   Chrome asks once for the site and its API, so the website can tell the
   extension is there. The addresses are `DEFAULT_API_URL` and
   `DEFAULT_WEB_URL` in `src/shared/server.js`; a fork with its own site
   changes them there and in `src/popup/popup.html`.
2. For your own server (`selfhost/README.md`), press **Settings** first, enter
   the **API** address, such as `http://localhost:8000`, not the web app's
   address, and press **Connect**. To switch later, press **Change** beside the
   server's address in Settings. That signs you out. A saved server is never
   replaced by the live one.
   Chrome asks to let the extension reach that one address. Allow it. Plain
   `http://` works only for this computer and private networks. Use `https://`
   for anything else.
3. On the live site, **Connect** also opens HireLoop in a tab: sign in there if
   you need to (Google, LinkedIn, GitHub or email) and press **Connect**. The
   panel signs in by itself. **Sign In on the Website** opens that tab again.
   Your own server asks for its email and password in the panel, with no Google
   button and no trip to the live site (Raymond's call, 2026-12-28).

| Route | Use |
| --- | --- |
| `GET /autofill/config` | Public check that the address is a HireLoop API. |
| `POST /autofill/session`, `POST /autofill/session/refresh` | Email and password sign-in, and token refresh, through the API to Supabase Auth. |
| `POST /autofill/session/logout` | Sign out. Ends the session at Auth so the stored refresh token stops working. |
| `GET /autofill/me` | Your profile, Application answers, experience bank, the resume to attach, and whether Fill Verification Codes From Gmail is on. |
| `GET`/`PATCH /applicants/{id}/answer-bank` | Your Answer Bank: read for a fill, and added to when an application is recorded as sent. |
| `POST /autofill/draft` | A drafted answer to one written question. Counts against `AI_AUTOFILL_CAP`, a daily limit, unless your own API key wrote it. |
| `GET /autofill/ai` | Which model can write answers now (your own API key, your Settings > AI Models writer, the local model answering, your Claude connected, drafts left today), for the **Autofill with HireLoop AI** button. Asks no model. |
| `POST /autofill/claude/requests`, `GET`/`DELETE .../{id}` | The Claude path: hand one written question to your own Claude through the MCP server, poll for its answer, stop waiting. |
| `GET`/`POST /autofill/cover-letter`, `GET /autofill/cover-letter/{id}/file?format=pdf\|docx\|txt` | Cover letters: look up the saved letter for this job (else your default letter), ask your server to write one, and read a letter's file to attach it. |
| `GET`/`POST`/`DELETE /autofill/claude/token` | Connect Your AI: the personal token inside the prompt Copy Prompt copies for Claude. |
| `GET /autofill/resumes`, `GET /autofill/resumes/{kind}/{id}/file` | Your resumes, the one this page's form gets (tailored for this job, else starred), and its file, for the form and for **View**. A built resume comes as a PDF. |
| `POST /autofill/ats-score` | The ATS score of that resume for this job: the saved posting this page belongs to, else the page's own text. |
| `GET /applicants/{id}/applications/next`, `PUT .../{job_id}/fill`, `POST .../{job_id}/finish` | Auto Apply's queue: the next jobs to open, each tab's fill state, and how a run ended (`src/queue.js`). |
| `POST /applicants/{id}/gmail/notify` | Asks your server to email you from your own Gmail about a tab that needs you or failed. Quietly not sent when Gmail is not connected or past `GMAIL_NOTICE_DAILY_CAP`. |
| `POST /applicants/{id}/gmail/code` | Asks your server to look in your Gmail once for the verification code, or on an envelope press the verification link, of the page at an address (see "Verification codes from Gmail"). 409 while the switch is off. |
| `POST /site-accounts/typed` | The email and password you typed on a Create Account form yourself, sent when you press its button. |
| `POST /site-accounts/for-page`, `POST /site-accounts/sign-in` | A job site's account for the page's Create Account or Sign In form (below). |

**Add to Tracker** in the panel saves the open job without filling anything
(`POST /jobs/added-by-link` with `track_only` and `description`). It shows
only on a page whose address looks like a job (`JOB_ADDRESS` in
`src/popup/sidebar.js`) and that HireLoop neither lists nor tracks
(`job_posting_id` from `GET /autofill/resumes`, which knows a job in
any form of its link: `docs/extension-resume.md`). `trackPage` in `src/background.js` injects only
`src/content/job.js` to read the link, company, title and job text. `jobText`
takes the page's own `JobPosting` data when there is exactly one and it names
the open job, else the page's text without menus, footers, forms and cookie
notices, else (under 200 characters left) the whole visible text. After a
fill it sends the text the page had before it (`unfilled` in `main.js`), so
answers HireLoop put on the page are not saved as the description. Fill's own
tracking sends no description for the same reason.

It also puts a job on your tracker as **In Progress** when you press Fill on
its form (`POST /jobs/added-by-link` with `track_only` and `started`), and
saves your answers as you type (`PUT
/applicants/{id}/applications/{job_id}/sent` with `draft`). When the site
confirms your own submit, it marks the job applied (`POST
/jobs/{id}/applied`) and saves the final answers the same way. Which resume and why:
`docs/extension-resume.md`.

Server settings in `selfhost/.env`: `AI_AUTOFILL_CAP` and `AI_AUTOFILL_SHARE`
set the daily limit on drafted answers. Compose passes `ANON_KEY` to the API
as `SUPABASE_ANON_KEY`, the key it sends to Auth when you sign in.

## Use it

1. Open a job application form on Greenhouse, Lever, Ashby, Workday,
   SmartRecruiters or a company's own page.
2. Click the toolbar icon. HireLoop opens in Chrome's own side panel,
   docked beside the page (the page makes room; nothing covers the form).
   It shows the review layout at once: the job, the counts at 0 and the
   **Resume and ATS score** box, where you pick the resume this job gets
   (the one tailored for it, else your starred one, is picked to start).
   The form attaches it and your AI writes the form's answers from it. The
   pick holds for this tab only. Opening the panel never fills or changes
   the page. The one big **Fill** button sits right under the counts; while a fill
   runs it is greyed and reads **Filling…**, and after it, **Fill again**.
   If a fill takes more than 5 seconds, **Cancel** appears beside it. It stops
   the fill: what was filled stays, the rest is listed under **Needs you**,
   and **Fill again** finishes it. **Clear What HireLoop Filled**, under the filled
   fields, blanks what a fill set and you haven't changed, and unticks the boxes it
   ticked. Some sites' lists, choices and uploads can't be blanked: the panel names
   those. There is no End review button: closing the panel keeps the review, and
   opening it again shows what was filled. The review ends when you leave the page
   or sign out. Press **Fill**, or press **Alt+Shift+F** on the page,
   which opens the side panel and fills in one step (change it at
   `chrome://extensions/shortcuts`). **Open or close HireLoop** there has no
   keys until you pick some.
   Pick the panel's **Appearance** in its Settings: System (the default, the
   same as this computer), Light or Dark.
   **Next** under **Needs you**, or **Alt+Shift+N** on the page, goes to the next
   field that still needs an answer, in page order (change the key at
   `chrome://extensions/shortcuts`).
   Answers that apply to one site only are in HireLoop, on My Profile >
   Application Answers > **By Site**. "Have you worked here
   before?" applies on every site. It is left for you, under **Needs you**, until you pick **No**
   there, and always when the company is in your experience. A question whether the
   company ever gave you an employee ID (Cisco's wording) follows the same answer.
   Workday's own field for it (`candidateIsPreviousWorker`) is known by name,
   whatever the company writes there; elsewhere on the form the wording decides. Your skills are
   filled in until you pick No; a skills switch turned off in an older version
   of this panel still counts until you save an answer. Each answer to a question has an **Edit** link in the
   panel that opens the place in HireLoop where you change it. A field marked
   red turns green as soon as you answer it.
   With the panel closed, the toolbar icon shows how many fields and written
   questions still need you, or `✓` when none do, until the tab opens another page.
   To have it on top of the page instead, open **Settings** and pick **On top
   of the page** under **Where HireLoop opens**. The same panel then covers the
   page's right edge. The arrow at its top folds it to a small HireLoop icon on
   that edge, and so does Escape inside the panel, which puts the cursor back
   where it was on the page; press the icon to open it again. The × on the icon, or beside the
   arrow, closes HireLoop on that tab until you press the toolbar icon. When
   the extension is reloaded or updated, its old panel leaves the page by itself;
   a press in one that is still there only says to reload the page. The
   toolbar icon opens and folds it too. The icon shows on a page once you clicked the toolbar icon there, and
   on hiring systems' pages by itself. On
   Chrome's own pages, where no extension may draw, the toolbar icon opens
   HireLoop in a tab.
3. The side panel shows the review. Each tab keeps its own review, so
   switching tabs switches it, and an unfinished draft stays with its form.
   Opened as its own browser tab and active (`chrome-extension://<id>/src/popup/popup.html`),
   there is no job page to fill, so it opens on Settings; **Back to review** switches.
   The top counts (Filled, Needs you, Questions) jump to their section:
   - **Resume and ATS score**: the resume this form gets (the one tailored
     for this job, else your starred one), with **View** to open the file
     itself (a PDF opens in a tab, anything else downloads; no web sign-in)
     and a list to switch to another for this tab. A switch
     re-attaches the file and fills your name, contact details, jobs and
     schools again from it. The fill always takes those from the resume the
     form gets (an uploaded resume's own header and entries), and your
     Application answers from your profile. HireLoop AI's answers read that
     resume too. Below it, the resume's ATS score for this job, the
     keywords it misses and what to fix; **Get HireLoop AI suggestions** asks your
     server's model. On an application step that shows no job description,
     the score uses the job you saved in HireLoop when the address matches.
   - **Needs you**: required fields your data does not answer, with the reason.
     Answer one on the page and **Fill again** drops it from the list.
     A decline you saved that the form does not offer is listed only when the
     question is required; an optional one stays blank.
     A question that only looks like a saved answer is left to you, not guessed:
     work authorization or sponsorship for another country (or on a job that
     looks to be outside the United States, unless the question names it), a
     GPA, school, degree or location box that asks something else, and a
     box that asks two questions at once. "Without sponsorship" wording is
     answered by its meaning, and so is work "for any employer" or "without
     restriction" (Yes only when you need no sponsorship), a finished degree and a degree under way are
     different answers, and a required preferred name gets your first name,
     marked to check. Search boxes are never touched.
   - **Written questions**: a plain list of the form's written questions.
     Click one to scroll to its field. The panel drafts nothing and inserts
     nothing. The answer comes from the button on the page (below).
   - **Cover letter**: a cover letter box or file field is filled from your
     saved letters (`docs/cover_letters.md`): the letter for this job if you
     have one, else your default letter. A text box gets the letter's text
     (marked "check"); a file field gets its PDF (Word, then plain text, if
     there is no PDF). The panel names the letter and says if it is
     job-specific or the default. With none saved, **Write a cover letter**
     asks your server to write one with the writer you chose in Settings > AI
     Models. A local model answers at once and the letter goes in. With
     Claude the panel shows "Waiting for your Claude", checks for the letter
     (up to 10 minutes) and offers **Use this cover letter** when it is
     saved. Fill never submits; only Auto Apply does, with Submit for Me on.
   - **Filled**: everything it filled, outlined on the page. Click a row to
     scroll to the field. Check each one. A list
     answer the page dropped is picked once more, on Workday's list buttons too
     ("Select One"). A box that stays empty is
     listed as needing you, never as filled.
4. On Workday, fill once on the first step. After you press **Save and
   Continue**, the next step fills by itself (closing the panel pauses this until you open it again).
   On a Workday application page the extension waits up to 30 seconds for
   Workday to draw the application itself, not just the page's header,
   before it reads the page. You still sign in yourself; Create Account is
   pressed only as **Create Accounts and Sign In for Me** says below. Real Workday pages can show their own
   security check, which HireLoop does not work around: you pass it.
   On My Experience it adds one Work Experience panel per job and one
   Education panel per school from your experience bank (with Workday's own
   **Add** button, which only adds an empty panel), types each date's parts
   into the month and year boxes and leaves only the last one (Workday checks
   a date when a box loses focus), searches Workday's school, field of study
   and skills lists, and adds your GitHub or website under Websites. If
   Workday already read your resume into a panel, it matches it to a saved
   entry (company and title, else company and start month; school; address),
   replaces what differs from the saved entry (bullets, dates, location, degree,
   major, GPA) and marks it to check, fills its empty boxes and adds a panel for
   each saved entry that has none. Text you typed and lists you opened stay,
   and so does everything when **Replace What the Site Filled In** is off or
   when you go back to a step HireLoop already filled. If Workday loads the whole
   page again, HireLoop no longer knows what you typed before. A job panel that
   matches nothing is cleared and becomes the next saved job that has no panel.
   If you typed in it, replacing is off, or it is a school or website, it is
   left alone and nothing is added; the panel asks you to check
   for missing entries. A required date that only says "Date", "Today's Date",
   "Signature Date" or "Current Date" (the signing date on Self Identify)
   gets today's date to check; a birth, start, available or graduation
   date never does. On Workday, a Computer Science major is tried as
   "Computer and Information Science", then "Computer and Information
   Sciences", then "Computer Science" (exact names), then a close match;
   other majors by their exact name first. Workday's list options, which it
   words "LinkedIn not checked" and sometimes lists twice, are matched by their
   own text. Its question lists all say "Select One Required", so the question
   above names them. Phone Device Type gets Mobile when a phone is saved, to
   check. The resume goes only into an upload that asks for a resume or CV (in
   its label, the question beside it or the heading above it) or that names
   nothing; a transcript, writing sample or any other upload is left empty and
   listed as needing you. Your resume counts as attached once the page shows its name (up to
   about 5 seconds), and a file the page already shows is not uploaded again.
   On other multi-step forms, press **Fill again** after each step.
5. Review the whole form and submit it yourself.
6. **Auto-track.** Always on while you are signed in.
   - **In Progress.** When you press Fill on an application form (two or
     more real fields, not an account page), the job goes on your tracker as
     **In Progress** with its company, title and posting link, once per
     link. A saved job moves to In Progress. A job in Auto Apply's queue, or
     applied or later, never moves. In the web app the job's page has
     **Continue Application**, which reopens the form.
   - **Answers saved as you go.** While the job is In Progress, the form's
     answers are saved to your own server about three seconds after you stop
     typing, and when you leave the page, so they are kept if you never press
     Submit. Press Fill on that form again and your typed answers go back
     into the boxes that are still empty and ask the same question. A choice,
     a file or a bot-check question is never put back.
   - **Applied.** The helper watches for your own press of Submit (it never
     presses it) and reads the form's questions and your answers at that
     press, before the page moves on, and keeps them for that tab, merged
     across a multi-step form. When the page then says the application went
     in (a thank-you message, or a hiring system's confirmation address
     such as Greenhouse's `/confirmation` or Lever's `/thanks`), the job
     becomes **Applied**. Words the page already had when you pressed Submit
     (help text such as "once you've successfully submitted") and words in
     another site's frame (an ad) don't count, so a Submit that failed
     validation is never tracked. It is dated today, and those answers replace the draft,
     with which resume and cover letter the form took. They show under
     **What You Sent** on its page. The save is
     tried twice. If it fails, the toolbar icon shows `!` and the reason.
   - **Answer Bank.** The answers worth reusing are also saved to your Answer
     Bank (`PATCH /applicants/{id}/answer-bank`), where you edit or remove
     them under Documents > Application Info. An answer goes there when your
     profile has nothing for the question, the question has at least three
     words, the answer is at most 300 characters, and it is not about one
     company or person. That includes the screening questions you answered by
     hand about being let go, outside work, government work, non-competes,
     convictions and business software; once your profile holds an answer,
     it is not saved to the bank. Essays (long-answer boxes) stay on the
     application. Dates and months are not saved, and neither is a value the
     site had already put in a box unless you changed it. A later form that
     asks in the same words (case, spacing, curly quotes and an asterisk
     aside) and has no saved answer gets it, marked to check; a list, radio,
     button or checkbox only when an option reads exactly the same. One
     HireLoop AI or Claude wrote counts as written for you, as below. Nothing
     is kept in the extension beyond a short cache for the session.
   - **Never collected:** passwords, emailed codes (every box
     `isCodeBox` in `src/content/code.js` calls a code box, whoever filled it, and
     every box HireLoop put a code in), government ids and tax numbers, birth dates, bank and card
     numbers and other payment fields, CAPTCHA and hidden fields, search
     boxes, file contents (a file field gives only its file name), blank
     answers, and the voluntary self-identification questions (gender, race,
     ethnicity, veteran and disability status, pronouns and the like). A
     doubtful question is left out. `src/content/answers.js` is the one place
     that decides.
   - The toolbar icon shows a check, or `!` with the reason if your server
     refused. One submit is tracked once, and the server keeps one
     application per posting link, so a job you already track moves to
     Applied instead of being added again.

**Autofill with HireLoop AI**, on the page. After a fill, each written
question's empty box (a textarea, a rich text box or a long text line) has
a small button in its top right corner (`src/content/question-button.js`).
This is one narrow exception to "never a card drawn over the page", which
the user approved: the review itself stays in HireLoop's panel, and the
button and its note are the only other things drawn on the page.

- **Answer Written Questions Automatically** (Settings, on by default): after
  a fill, every empty box that gets a button is drafted by itself, one after
  another, once your saved answers from last time are back. The first draft
  that fails, or a spent daily limit, stops the rest and says why under its
  box. Pressing Fill again, or signing out, stops them too. Closing the panel does not.
  A follow-up to another answer ("If yes, ...", `isFollowUp`) waits for a press,
  and a box for another person's name, email or phone is never drafted.
- **A form with an answer HireLoop AI wrote is never submitted for you**, even
  with Submit for me on: it waits for you to read it. A queued form that is
  complete without its optional questions is submitted with them blank, as
  before, so nothing is drafted on it.
- A real press only counts. A script's click does nothing.
- The button hides while the page's own fixed bar covers its place or its box
  is scrolled out of view: it once covered ADP's Next button.
- It uses your own API key first. Otherwise the writer you chose in Settings
  > AI Models, local or Claude, when that one can answer, else the other.
  With the local model each answer is one daily draft. With Claude, a fill
  sends all the form's empty questions (up to 40) in one request and a press
  sends that one; the extension polls for the answers, types each as Claude
  saves it, and the buttons read **Stop waiting**, which ends the request.
- The answer lands in the box only if it is still empty. A box with text
  never shows the button, and your own typing while HireLoop AI writes is
  kept.
- A note under the box says HireLoop AI wrote it, what would make it
  stronger (facts your saved experience lacks), and which placeholders such
  as `[name]` to replace.
- No button on a cover letter field, or on a question that checks for a bot.
  A local model on CPU is slow (qwen3.5:4b takes about a minute).
- With no model running, or no drafts left today, the note says why.

Outline colors: green is filled, amber is typed and worth a check, red needs
you, blue is a written question.

## Auto Apply: your queue, opened and filled in tabs

The web app's **Auto Apply** page keeps a queue of jobs you picked. Pick
rows on **Up Next**, press **Auto Apply**, and the extension opens the queued applications (each on the page that
holds its form: Lever `/apply`, Ashby `/application`, Rippling `/apply`,
Workable `/apply/`, Oracle `/apply/email`, iCIMS `/login`, Workday
`/apply/applyManually` (a locale or query in the address stays; an address
already inside the application is left alone), TikTok
`/resume/<id>/apply` (it asks you to sign in to TikTok; the extension
never does), Paylocity `/Recruiting/Jobs/Apply/<id>`, Jobvite
`/<company>/job/<id>/apply`; any other
address as the posting gives it) in
background tabs in that window, at most five at once, fills each one and
marks it for you (`src/queue.js`). A job you picked a resume for on **Up
Next** gets that resume, for its file and its AI answers:

- **Ready** (toolbar badge `✓`): every field it needs is filled. Check it and
  press Submit yourself, or, with **Submit for me** on (Settings > Auto
  Apply on the web app, on by default), the extension presses the form's
  Submit for you (badge `↑`) when the tab's one form has exactly one final
  Submit (Submit, Submit Application, Apply) and no CAPTCHA, password box or
  further steps (Workday's are left to you). If the page doesn't say the
  application went in within 20 seconds (28 when the submit loaded a new
  page), or the form comes back, the tab shows Needs you. The job is never
  pressed a second time, not in a new tab or after Chrome restarts either
  (`pressedJobs` in `chrome.storage.local`).
  **Auto Apply runs only after you allow it** (Settings > Auto Apply, off until
  then): without it the server gives the extension no job. The permission
  covers sending answers HireLoop AI wrote and, on Workday, pressing Save and
  Continue once on each filled step and then Submit. It still stops for a CAPTCHA, a code, a password box, a
  question with no known answer, or a draft with a `[blank]` to fill in.
  Both settings are read fresh for each form. After you change one, press
  Auto Apply again and the open tabs are filled again under the new choice;
  so is an open job you pick in Up Next. A Ready tab left to you says why: a
  CAPTCHA (many Ashby and Greenhouse forms carry a small reCAPTCHA badge),
  answers HireLoop AI wrote, or answers the page filled in by itself. A page where nothing was filled, where only its
  own pickers (language, country, location, city, state) were, or only an
  email and phone box, is never Ready: it shows Needs you.
  An answer HireLoop AI wrote that holds a link, an email address, a phone
  number or 12 words in a row copied from the page is never sent this way
  (`holdsOdd` in `question-button.js`): a job posting could tell the AI what to
  write. The job stays Ready and says why (`submit_odd`).
- **Needs you** (`!`): a required field your data doesn't answer, a written
  question, or a job-site account form is left for you. Your server emails
  you once if you connected Gmail (`../docs/gmail-notifications.md`). A tab
  also needs you when the extension can't read your saved data, and a page
  that only holds an embedded form reports after 45 seconds so the form
  speaks first.
- **Failed** (`×`): the job has no web address, or the extension may not
  enter its page. Your server marks it failed and emails you.
- **Closed** (`×`): the hiring system itself says the posting is closed
  (Lever, Ashby, Greenhouse, Workable, Oracle, iCIMS, and a Workday job's
  own address whose page says it doesn't exist). A posting iCIMS sends to its
  job search with `notFound=1`, or Greenhouse to the company's board with
  `error=true`, counts too; a Greenhouse job page never does. Your server hears it is
  closed, and the tab leaves the Auto Apply page's list. A state your server
  didn't take is sent again with the next report; a submit it didn't take
  leaves the tab as it was and the badge asks you to mark it on the Auto
  Apply page.

**A posting page with no form.** When the page a queue tab lands on has no
application form (no name, resume or password box; an upload that only scores
how well you match, as on Eightfold, is not one and gets no resume) and every Apply control
on it is a plain Apply link (`Apply`, `Apply now`, `Apply for this job`) to
one address, the tab opens that address, once
(`src/content/apply-link.js`). It must be on the page's own site (and not
another posting) or a hiring system. To another host name it goes only from
a company's own site to a known hiring system; on the same host it keeps,
where the path names the company, the same company. The address is read before anything is filled and opened as the
page wrote it. Nothing is clicked. The site's nav, header and footer don't
count (a header or footer inside the job's own `main`, `article` or
`section` does), and a form the fill worked on is never left. A button that
belongs to a form with text boxes, or sits beside typed boxes with no form,
may be the Submit (with no form, boxes past the button's own `section`,
`dialog` or `main` don't count): nothing is followed and you are not told to press it. The
same goes for **Easy Apply**, **1-Click Apply** and **Quick Apply**, which
can send an application at once. **I'm interested** is yours to press, except
on a SmartRecruiters posting, where it is a link that only opens the form
(`ONE_CLICK_FORM`; City of New York, 2027-01-01). No
link with `data-method` or to a document or archive is followed. Nothing is
followed while another control that starts with "Apply" leads elsewhere
("Apply filters" and "Apply with/via/using" a named service such as LinkedIn
or Indeed aside), and nothing is on a host that can't
tell one company from another (Jobvite `/careers/`, Dayforce
`CandidatePortal`, SuccessFactors, `myworkdaysite.com`, Paylocity).
Otherwise the tab waits and says why, on its badge, in the side panel and on the Auto Apply
page:

- **Press Apply on this page.** A form that then appears in this tab is
  filled, after a page load or a redraw (watched for five minutes).
- **This site wants to check you are a person.** The extension never touches
  the check; once you finish it the form is filled, or the Apply link
  followed.
- **Press Fill in the side panel** when a waiting tab moves to a page the
  queue may not fill. It also covers a form the tab can't see, such as one
  opened in a new tab. The reason goes away once your Fill finds fields.
- **This site isn't answering** for a page that never loads. The job stays
  queued, is not marked failed, and its tab holds none of the five slots.
  Once you close it, Start doesn't offer it again until the browser
  restarts, unless you pick it. If you take that tab somewhere else, it is
  not filled there unless it is the posting's site or a hiring system.

A box you typed in, or a list, radio button, checkbox or Yes/No button you
chose while a fill was running, is left as you set it.

A radio or checkbox question counts as required when its question, or the
element around it, carries a star (one hidden from screen readers too) or
`aria-required` (`requiredGroup` in `src/content/scan.js`). Without that,
Workday's required Yes/No questions were listed under **Optional fields left
blank**. The search stops at another question's box, so its star never counts.

Filling a tab yourself (**Fill**) never moves it to another page.

Workday's sign-in page (`/login?redirect=...`) counts as the job page it leads
back to on the same site (`jobPage` in `src/background.js`), so a listed job is
known there and a fill you started goes on after you sign in.

When you press Submit and the page says the application went in, the job
moves to **Applied** on your server, which emails you (one email; the
extension doesn't add its own for a queue job). The tab closes by itself two
seconds later, and its window with it when it is the only tab there, unless
your server didn't record the submit or you went to another site in it. Any
other tab in the **HireLoop** tab group closes the same way after its submit,
such as one a job's Apply link opened there. A tab outside the group stays. As soon as
the page confirms your submit, an **Application Submitted** pop-up names the job,
on a form you filled yourself too (`saySubmitted` in `src/background.js`). It
says when your server has it and then links to it in your Tracker, or says it
couldn't be saved. If the site moves to another of its pages within a minute, it
opens there again unless you closed it. It follows
the panel's Appearance setting. Done, Esc or a press outside it closes it. A
queue tab is never set to In Progress, but its answers are saved as you type and at your own submit, as above. A tab you close without
submitting shows as **Tab Closed** on the Auto Apply page; Remove there
closes the tab without that. **Auto Apply** again fills the free tabs from
the queue. The queue takes no Workday jobs for now (`NOT_YET` in
`backend/app/auto_apply/hosts.py`): open one yourself, press Fill, and each next
step fills itself once you press Save and Continue. On an Oracle job, Auto Apply with Submit for me
on presses Next once on the first page, which asks only for your email and the terms, and fills the
page after it. Any emailed code and every later Next are yours. The extension never presses Next for
you outside Auto Apply's tabs, presses Create Account only as Create Accounts and Sign In for Me says, and Submit
only as Submit for me says above.

A tab's mark counts every frame with a form, so a careers page that embeds
the hiring system's form shows **Needs you** while that form has gaps, even
if the page's own small form filled. A queue tab fills only its form's
site, a hiring system's site, and the page the job's link first lands on;
follow a link from it to anywhere else and nothing of yours is typed there.
A queue tab speaks for its job only on that job's own pages: a site the
queue let it fill and, on hiring systems whose address names the job posting
(Greenhouse, Lever, Ashby, Rippling, Workable, iCIMS, Oracle, Workday), the
same posting. Move the tab to another posting or site and the extension
treats it like a tab outside the queue: drafts, saved answers, fill counts
and a Submit go by the page's own link, never to the queued job, and
another posting on the same hiring system is not filled for you. The page at
the moment you press Submit decides, so a thank-you page on another site
still finishes the job. Known limit: a move from one hiring system to a
different one still counts as the job's own form, because careers pages
lead there on purpose. Signing out forgets the queue's tabs and the Tab Closed list.

Auto Apply needs two things the rest of the extension doesn't:

- **Permission to fill job sites you didn't click on.** The queue opens
  sites for you, so `https://*/*` is a required permission (`host_permissions`),
  given when you install the extension, with no setting for it (Raymond's call,
  2026-12-27). To limit it, use Chrome's own **Site access** under
  `chrome://extensions` > HireLoop > Details. The queue then opens nothing on
  the sites you left out and the Auto Apply page says so; Fill asks in its click.
  Your server's or web app's address on plain `http` is asked for when you
  connect and sign in.
- **A link to the web app.** Once you connect to your server, the extension
  registers one small script, `src/web/bridge.js`, on your web app's
  address only (the `web_url` your server names). It passes the page's
  requests to the service worker, which answers just five messages
  (`ping`, `run/open`, `run/status`, `run/show`, `run/close`) and only for
  pages whose origin is exactly that address. No profile data goes to the
  page: only job ids and each tab's state. **Forget server** removes it.

Onboarding's practice batch and Settings' Workday sign-up are not in this
extension yet; the web app shows that.

## ATS score for the job you have open

Open a job posting, click the toolbar icon and open **ATS score for this
job**, then **Check this page**. The side panel reads the page's title and text
and your HireLoop server scores the resume this tab's form gets (the one you
switched to in the panel, else your starred one) against it: a number out
of 100, the missing keywords and the top things to fix. **Get AI
suggestions** asks your server's model (Ollama by default) for more advice;
it uses one Tailor run. Nothing goes anywhere but your own server
(`../docs/ats_score.md`).

## Job site accounts and the Password Manager

Some job sites ask you to create an account before you apply. When you
press **Fill** on such a page:

- **Create Account form** (two password boxes, a "Verify password" box,
  `autocomplete="new-password"`, or a Create Account / Register button):
  the extension asks your server for this site's account. The server makes
  a 20-character password (shorter only if the password box has a
  `maxlength`), encrypts it with `SITE_ACCOUNTS_KEY` and saves it with your
  profile email, then the extension types both into the form. If the site
  already has a saved account, it fills that one instead: it never makes a
  second password for one site.
  If you change the email or the password on the page, HireLoop saves what
  you typed when you press the site's Create Account button. It saves nothing
  before that press, or while the two password boxes differ.
- **Sign In form** (one password box): it fills the saved email and
  password for this site, if there is one, then presses **Sign In** (below).
- **Change password form** (current + new): left alone.

**Create Accounts and Sign In for Me** (the panel's Settings; on by default, one
choice for every site and browser) is for pages you fill yourself. Auto Apply's
own tabs always do it, since you allowed that. HireLoop presses the Create Account
button for you, once, when all of these hold: you pressed Fill or Auto Apply
opened the tab; the email and password boxes hold the account your server has
saved; every required box is filled, and the terms box is ticked; the page has
no CAPTCHA, bot check or code box; and the form has exactly one visible,
enabled Create Account button. It is pressed once for each saved account on
this browser (until you sign out of HireLoop), never while you are typing in
the form or did in the last five seconds, and never on a queue tab that was
refilled after a restart. The setting is read again before each press, so
turning it off takes effect at once. If the site answers with
an error, the panel repeats it. The panel says when it pressed, or why not.

HireLoop ticks the terms box, and a box that only consents to creating the
account, whether or not the site marks it required (Workday often does not,
and then refuses the form). Untick it if you don't agree. Create Account is not
pressed while such a box is unticked: the one press for that account would be spent on an error.

**Sign In** is pressed for you when you pressed Fill or Auto Apply opened the
tab, under the same setting and the same guards, when the site has one saved account and shows no
error. It is one press for each site and account: a password the site refused
is never pressed again until a form past the sign-in opens. You always do any CAPTCHA or emailed link yourself, and any emailed
code HireLoop does not fill (below). Your saved accounts are in the
web app's **Password Manager** (**Passwords** in the sidebar, `/passwords`):
**Show**, **Copy**, **Edit** (after you change it on the site) or **Remove**
each one, or **Add Password** to save one you made yourself (leave the password blank and
the server makes a strong one). The extension fills those on the site's
Sign In form too.

Safety rules:

- The site an account belongs to is the page's own host name, taken from
  Chrome (the address of the frame the script runs in), never from the
  page. So a page can only ever receive its own site's password.
- Passwords are filled on `https` pages only (`http` only on this computer,
  for tests).
- The side panel shows dots for a password until you press **Show**. A
  password never reaches the extension's storage or its logs. The server sends it with `Cache-Control: no-store`.

Routes (`backend/app/routers/site_accounts.py`):

| Route | Use |
| --- | --- |
| `POST /site-accounts/for-page` | the account for a Create Account form (made and saved first, or the site's existing one) |
| `POST /site-accounts/sign-in` | the site's saved accounts, for its Sign In form |
| `GET /site-accounts`, `POST /site-accounts`, `GET /site-accounts/{id}/password`, `PATCH`, `DELETE` | the Password Manager's list, Add, Show, Change and Remove |

## Verification codes from Gmail

Some sites email you a code while you create an account. HireLoop can fill it
if you turn on **Fill Verification Codes From Gmail** (the web app's Settings >
Auto Apply, off by default; the envelope opens it while it is off). It needs Google sign-in
with permission to read Gmail, never an app password, on a server with a
Google client. With it off, the extension waits for no code
and asks for none, and you enter it yourself. An emailed link is always
yours to open: the envelope can only show it to you (below).

Your server reads Gmail for a code at three times only:

- **After HireLoop fills a Create Account form.** In that tab, on the same host
  name, for 15 minutes, HireLoop watches for one empty code box. While it shows,
  the extension asks your server every 5 seconds, for at most 2 minutes (after
  a server error or a lost connection, after 10 seconds, then every 20). It
  fills one code for each sign-up, and a reload does not start the 2 minutes
  again. It stops when you type in the box.
  When two tabs sign up on one hiring system within 15 minutes, it
  types no code by itself: their emails look alike. Press the envelope instead.
- **After HireLoop fills Oracle's email step.** The same wait, for the six boxes
  of the code step that follows. All Oracle sites are one hiring system, so two
  Oracle tabs within 15 minutes type no code by themselves: press the envelope.
- **When you press the envelope** in the panel's top bar: one check of the last
  15 minutes. Use it for a code the first way missed, such as a resent one.
  With the switch off, a press says to turn it on in HireLoop, and **Open
  HireLoop** opens that page of Settings. Where the
  server does not offer the switch, because it has no Google client, there is no envelope.

The extension learns the switch from `gmail_codes` in `GET /autofill/me`: `on`,
`off`, or null when the server does not offer it. That read never checks Gmail.

The switch itself is only in HireLoop (Raymond's call, 2027-01-01): the panel's
Settings has no row for it. Never call the Google sign-in route from the
extension: the sign-in is checked against the website's session
(`../docs/gmail-notifications.md`).

A code is typed only when its email's sender matches the page: the site's own
domain, or its hiring system's. Oracle's code emails come from the company, so on
an Oracle page an email from the company of your tracked application for that
page counts too (the same host and site). The sender must show the company, by
its name or domain; naming it in the subject is not enough
(`../docs/email_tracker.md`). The envelope also accepts a sender from any
known hiring system or a company on your tracker. It shows such a code in the
panel with its sender's domain and **Copy**, and types nothing. It shows a matching code
the same way when it could not fill the box.

Some sites, such as Workday, email a link instead. When the envelope finds no
code but the page's own site sent a verification link, the panel says "Here's the
email from ...", names the host the link opens, and shows **Open Verification
Link**. Nothing opens until you press it. The extension checks the link again
at the press: https, and the page's own host or its hiring system's. On a
`myworkdayjobs.com` page only the same host counts. The rest of the rules are in
`../docs/email_tracker.md`. The automatic wait never shows a link. The link stays in
the panel's memory only, and goes when the page or tab changes, you sign out or
the panel closes.

**Verify** is pressed for you only in a tab Auto Apply opened, once for each
tab and site, with **Submit for me** on. The
form must ask for nothing but the code and have one Verify button (it may also
say Confirm, Continue or Submit Code), no CAPTCHA and no password box, and you must
not be typing. It is never pressed in a queue tab that was refilled after a
restart.

On Oracle's "Confirm Your Identity" step **Verify** is also pressed in a tab where
you pressed Fill, after HireLoop or the envelope typed the code: once for each tab
and site, while **Create Accounts and Sign In for Me** is on (Raymond's call,
2027-01-01). Keep me signed in is left as it is, and Resend and Cancel are never
pressed. On other sites the envelope presses nothing.

The extension never saves the code: it is only in the page's box or shown in the
panel. The panel's "Filled the code from ..." line keeps the sender in session
storage. The code box finder is `src/content/code.js`, the wait is
`src/content/code-watch.js`, and the press is `pressVerify` in
`src/content/submit.js`. What the server reads: `../docs/email_tracker.md`.

## Privacy and safety rules

- No analytics, no telemetry, no third-party requests and no remotely loaded
  code. Only the service worker uses the network, and only to the configured
  server. `test/no-remote.test.js` checks this.
- It has no access to a site until you press the button or the shortcut on
  that tab (`activeTab`), or, once you allow Auto Apply, until the queue
  opens a job in a tab. The one always-on content script is the bridge on
  your own web app's address (see Auto Apply above).
- The access token lives in `chrome.storage.session` (cleared when the browser
  closes). The refresh token lives in the extension's own IndexedDB. Scripts
  injected into pages cannot read either. `chrome.storage.local` holds only
  the server address, the web app's address, your email, the panel's
  Settings and the ids of jobs whose Submit HireLoop pressed and no site
  confirmed. Chrome lets content scripts read and write it by
  default, so the service worker locks it to the extension's own pages
  (`setAccessLevel`, `TRUSTED_CONTEXTS`) each time it starts: a page script,
  even one on a job site Auto Apply opened, can't read the address or point
  your tokens at another server. No content script touches
  `chrome.storage`; when the server or account changes, or you sign out, the worker tells
  each tab to close its review (`reviewReset`). A new server address is
  checked as a HireLoop API before it is
  saved or sent a password, and an account that isn't an applicant's is
  signed straight back out. **Sign out** ends the
  session on your server and removes both tokens. **Forget server** also
  removes the host permissions it asked you for (a server or web app on plain
  `http`); `https://*/*` came with the install and stays. A request for your data that
  was still on its way when you signed out is refused when it answers: it
  is never cached or handed to a page, so the next person on a shared
  browser profile never gets your profile. `test/security.test.js` and
  `test/no-remote.test.js` check this.
- A saved job-site password goes only to the page of the site it belongs
  to, and only when you press Fill there.
- Your data is fetched when you fill a page and cached in session storage for
  two minutes. Nothing from the page goes anywhere, except when a written
  question is drafted (by a fill, or by your press of **Autofill with
  HireLoop AI** with the automatic setting off): the question and the
  page text go to your server, which passes them to the model it is set up
  with, after the server removes identity details. With your own API key,
  that model is Anthropic's or OpenAI's, under your account. Auto-track
  sends the form's address, company and title to your server when you press
  Fill, then the answers the form holds as you fill it in and at your own
  submit (never the kinds listed under Auto-track above). Those go to your own
  server and to no one else. A check for a verification code sends the page's
  address and a time (above). Auto-track reads the page's text in your
  browser only, to see if it says the application went in.
- No job page can message the extension: it has no `externally_connectable`,
  the only `window` message listener and `postMessage` are the bridge's, which
  runs on your web app's address only and answers the queue messages above
  for that exact origin, and the review is drawn in the extension's own side
  panel, never in the page's own document. With **On top of the page** that
  panel is the extension's own page in a frame, inside a closed shadow root:
  the page's scripts can't read it. `popup.html` is the one file the manifest
  lets pages reach, under an address that changes each session
  (`use_dynamic_url`), and the service worker refuses a framed panel in any
  tab where it did not put one. The other thing drawn on the page is the small
  **Autofill with HireLoop AI** button and note in a written question's empty
  box, in a closed shadow root that only a real press moves. The page's content
  script keeps the fields and sends the side panel only what it shows
  (`src/content/review.js`); the side panel's actions go back by row number,
  and the content script answers only the side panel page (and the worker's
  `reviewReset`, which only closes the review). Only its own content scripts and side panel reach the service
  worker, which keeps sign-in, server and token requests side-panel-only
  (`test/no-remote.test.js` checks all of this).
- "Open form" links in the panel accept only `http` and `https` addresses.
- **A scripted click's input event is trusted.** `el.click()` on a checkbox reports `isTrusted` true, so click
  only through `safeClick`, which tells `watchTyping` the click is HireLoop's. Without that, Auto Apply takes its
  own tick for the person typing and never presses Submit.
- **A real person presses Submit, unless Submit for me does it.** Outside
  that one checked press (`pressSubmit` in `src/content/submit.js`, asked
  for by the queue only for a Ready tab, and only when the page has one
  final Submit and no CAPTCHA, password box or Workday steps), and in Auto Apply's tabs a Workday step's button (`pressNext`), the helper
  never clicks Submit, Apply, Next, Continue, Save
  or any button that would send the form. Every other click it makes (opening a dropdown, picking an
  option, ticking a box) goes through `safeClick` in `src/content/fill.js`,
  which refuses such a button (the other exceptions are `pressCreateAccount` and `pressSignIn`, for Create Accounts and Sign In for Me) (a submit-type button or input, or a button
  whose words say it sends or moves on) and cancels any form submission that
  the page's own scripts start during the click. A dropdown opened by such a
  button is left for you. Nothing in `src/` calls `form.submit()` or
  `requestSubmit()`. The one key it sends is Enter, into a Workday prompt's
  own search box outside any form, which runs that list's search
  (`searchEnter` in `src/content/workday.js`). The one other button it
  presses on purpose is a Workday section's **Add**, which adds an empty
  panel. `test/never-submit.test.js` checks all of this; do not weaken it.

## Limits

- A form inside another site's frame cannot be reached with `activeTab`. The
  panel links the embedded form so you can open it in its own tab. A frame
  from the same site is filled too. The panel shows one form, the one with
  the most fields HireLoop knows, with no menu of the others. Beside a hiring
  system's embedded form, the page's own form is left alone unless it takes a
  file or a password.
  A careers page that loads its hiring system's form in a frame after the
  page opened is watched for 60 seconds: a frame of a hiring system (only
  those hosts) that shows up in that time is filled too, once its fields have
  settled, when Chrome lets the extension into it.
- Screening questions (relatives at the company, agreements with an employer,
  government work, being fired, outside work, a criminal record and so on) are
  answered only from the Screener Facts on My Profile (`SCREENERS` in
  `src/content/matcher.js`), never by default. A saved Yes is marked to check,
  and a criminal record Yes is left to you. Arrests and pending charges are
  not convictions, so those questions are left to you too.
- Experience with "the tech stack for this role" and work in an enterprise
  software environment are answered only from Software Jobs on My Profile,
  which shows when your roles are software ones. A Yes is marked to check.
- Working weekends, weeknights or overtime, and contacting your current
  employer, are answered from Availability on My Profile, only when a question
  asks that one thing.
- ADP draws its radio buttons as `role="radio"` elements and its drop-downs
  inside a shadow root (`drawnRadios` and `shadowSelect` in
  `src/content/scan.js`). Its older radio inputs have no `name`, so the ones
  that share a container are one question.
- Questions and boxes about text messages on your application follow the Text
  Messages answer on My Profile (`textsAnswer` in `src/content/submit.js`). Yes
  answers Yes and ticks the box, even with Tick Agreement Boxes for Me off. No
  answers No and never ticks one: a required box is left to you, and so is one
  the site ticked itself. With no answer saved, they are handled like any other
  agreement. A question that also asks about something else (calls, email, a
  privacy policy, a background check) never gets the saved answer, and marketing
  or job alert texts are never agreed to.
- A radio button the page hides is still read when a visible `role="radio"`
  element holds it (Rippling): its answer is that element's words (`drawnRadio`
  in `src/content/scan.js`).
- When you decline to say, "Not Specified" counts as declining. A list with no
  way to decline is left for you, never answered with a guess.
- Custom dropdowns are best effort. If a list does not open or no option
  clearly matches, the closest one is picked and marked to check for the
  facts in `CLOSEST` (`src/content/options.js`); any other field is left for
  you. An option that rules the saved field out ("Engineering (Non-Computer
  Science)") is never its match. A New York City borough also tries "New York City". Lists are opened with a whole
  press (pointer and mouse down and up, then click), because Greenhouse's
  live forms ignore a lone mousedown or ArrowDown, and a searching list is
  pressed open before typing, because Greenhouse searches its schools and
  disciplines only while the list is open.
- Checked on a live Greenhouse posting (2026-12-10): names, email, phone,
  resume, school, degree, discipline, links, yes/no questions and the
  voluntary self-identification lists fill. Left for you: the phone country,
  "Are you currently located in the US?", the consent box and the city
  (Greenhouse's location search was unreachable from the test machine).
  Attaching the resume uploads it to Greenhouse's storage right away, as it
  does when you attach it yourself; that is not a submission.
- Workday is checked on a mock flow built from how Workday's pages behave
  (`test/fixtures/workday-apply.html`): the sandbox that builds HireLoop
  can't reach Workday sites. Run `npm run test:workday-live` on your own
  computer to check a real one (below). On Workday, "How did you hear about
  us" gets your saved answer when Workday's search has it (on Adobe's
  Workday, Enter lists LinkedIn twice; the first is picked, 2026-12-12);
  "previously worked here" is left for you unless you picked **No** for it
  (above). That No also answers "applied here before", to check, but only
  when your tracker has no application to that company
  (`asksAppliedHere`; Raymond, 2027-01-01). Left for you too are felony, relatives, earlier employment, confidentiality and salary range
  questions. "18 or older" is Yes when you saved no answer, to check, and
  "16 or older" (14 and 15 too) is always Yes.
  Sponsorship asked as "I do not need any sponsorship" is answered from your
  saved answer, or left blank when your saved facts do not settle it. A menu
  in the page's header is not a field. The first real Workday application was
  filled through My Information, My Experience and Application Questions 1 of
  2 (2026-12-17), and Raymond tested it again by hand up to Terms and
  Conditions (2026-12-28). Workday may load the page again between steps:
  `background.js` (`fillReloaded`) then starts the fill on the new step. A date the helper can't place is left too. A box labelled
  "Today's date", "Date signed" or "Signature date" gets today's date,
  marked to check. Skills are searched one by one (at most 30), each waiting up to about 6 seconds for its own results; the same name, also with bracketed notes such as "Python (Programming Language)", is picked first, then the same product's other spelling (`closeSkill`: "Apache Cassandra" for Cassandra, "React.js" for React), then the shortest name that starts or ends with the skill (`nearestSkill`), marked to check. A pick has 4 seconds to show in its box (`PICK_MS`): with 0.8 seconds a slow Workday had its school searched again and marked red. Skills already in the box stay, the missing ones are added, and the review names any not added. Workday hides its required star from screen readers; the
  helper still reads it, so a required field it can't answer is flagged
  "needs you" (checked live on eBay's Workday, 2026-12-12).
- SmartRecruiters' own form (`jobs.smartrecruiters.com/oneclick-ui/...`,
  `src/content/smartrecruiters.js`) is built from nested shadow roots. Title,
  Company, Institution and City are lists that search as you type: typed words
  count only once an option is picked. A date counts only after Enter, typed as
  `2024-03-01`: "03/2024" is read as January. Each saved job and school is
  added as its own entry and kept with that entry's Save, which sends nothing.
  An entry missing a needed part is filled, left open and marked "needs you".
  Entries already there are not added twice, and nothing is added beside one
  HireLoop can't match. The site's own "autofill from resume" box is left
  alone. Entries come after the contact boxes, which otherwise stay empty for
  many seconds. Read a custom element's `value` attribute, never its `value`
  property: a content script can't see the property, so every pick and date
  counted as missed (2027-01-01). A fixture must not set such a property.
  A refused upload leaves the file's name in the Resume box and opens the
  site's own dialog, a moment after the box stops being `disabled`:
  `checkResume` then says "needs you" instead of filled.
  The page hides its posting's number in a script: `postingOf` in
  `background.js` reads it, so the panel and the tracker know the job. Checked
  on a real posting with made-up data, nothing sent (2026-12-31).
  Its second step's labels hold a `<slot>` and the words sit outside the field,
  so read labels through `labelText`, never a label's own `textContent`:
  before, each box was an "Unlabelled field" and no agreement was ticked
  (2027-01-01). That step fills by itself once the person presses Next.
- A filled page that ends in Next or Continue, with no Submit, is **Press
  Next** (`moreSteps`), never Ready: a job said Ready to Submit after the first
  of two steps (Raymond, 2027-01-01). Auto Apply's own Workday and Oracle steps
  stay Ready, since that is what moves them on.
- Oracle: Escape on a **closed** list clears the picked answer, so
  `closeList` sends it only to an open one. Before that, Country and City
  were picked, wiped and still shown as filled (Raymond, 2026-12-28). Its address
  boxes appear after the country, and picking a city or postal code also
  sets the county and state, so those are left as the site set them unless
  the county is not the saved one. A saved answer
  replaces what a site put in a box by itself, such as a resume importer's
  guess or a city in capitals (`siteAnswer`), never what the applicant typed or a job or school
  entry, except a Workday panel that matches a saved entry (`replaceAnswer`
  in `workday.js`). **Replace What the Site Filled In** in Settings turns it off. Oracle's unnamed licenses are removed. `test/oracle-address.test.js` fills whole
  addresses in 20 places on a copy of these lists; the real site is not
  checked with this fix yet.
- Tested on real postings with a made-up applicant, nothing submitted
  (2026-12-28): Greenhouse, Lever, Ashby, Workable, Jobvite, JazzHR,
  BambooHR and Recruitee. Rippling and SmartRecruiters showed that test
  browser a bot check, iCIMS could not be reached, and Taleo had no posting
  to try. The home page's list (`extensionSystems`, `frontend/src/app/(landing)/data.ts`)
  says the same: update both together.
- Dates split into month, day and year boxes outside Workday are left for
  you, except an education end date: "End date month" and "End date year"
  under an Education heading (Greenhouse) get your graduation month and year.
  The same words under a job are left alone.
- Auto-track sees only a tab you filled (there is no always-on content
  script). A submit that loads a page on another site (another origin) can't
  be read, since Chrome takes back `activeTab` there, so that job stays In
  Progress until you mark it Applied in the web app. Its confirmation words and addresses
  (`src/content/submitted.js`) are checked on local fixtures only, not yet on
  live hiring systems; a site whose thank-you says something else needs a
  phrase added there.
- Chrome gives the side panel no page access of its own (no `activeTab`
  grant for clicks inside it). The toolbar icon and Alt+Shift+F grant it
  for the open tab, so **Fill** in the side panel works after one
  of them on that tab; otherwise the side panel says to click the icon.
  Don't move filling to a button-only flow in the side panel: it fails on
  every new tab.
- The panel on top of the page stays when the tab loads another page of the
  same site. On another site it needs a new click on the toolbar icon when you
  limited **Site access** in Chrome. A page's own full-screen dialog can cover it.
- `sidePanel.open` works only inside the click, so the worker can't read the
  setting first. With **On top of the page** Chrome's side panel is turned off,
  the open fails, and only then is the setting read (`clickedOnPage`). Don't
  move the read before the open: the side panel then never opens.
- Chrome tells the worker nothing about whether the side panel is open before
  Chrome 141, so the open or close shortcut opens it and also sends `togglePanel`: a
  panel already open in that window closes itself, and one that is only now
  opening isn't listening yet.
- `chrome.runtime.getURL` gives `popup.html`'s changing address, in the service
  worker too. Chrome blocks that address as a tab (`ERR_BLOCKED_BY_CLIENT`), so
  open the tab with the plain path, as `clickedOnPage` does. To check that a message comes from the panel, compare with
  `chrome-extension://<id>/...`, as `review.js` does, or the panel is ignored.
- Fields inside closed shadow roots cannot be reached.
- On your own server an account without a password can't sign in to the
  extension: set one on the website first.
- The panel learns of a website sign-in from `chrome.storage.session`'s
  `accessToken`, not from `email`: signing in again with the email already
  saved changes no `email`, and the panel stayed on Sign In.
- Avature (IBM) keeps its resume upload in a closed step until **From Device**
  is clicked. A file put in it shows nothing, so Fill opens the step after
  attaching (`openStep`), cancelling the click that would open the file window.
- An account without a password signs in with **Sign In on the Website**.
- The sign-in brake is five failures per email in 15 minutes, kept in the
  API's memory. It resets when the API restarts.

## How it is built

```
manifest.json
src/background.js      service worker: sign-in, tokens, API calls, injection
src/queue.js           Auto Apply's queue: opens, fills and tracks tabs
src/shared/server.js   server address checks, shared by side panel and worker
src/popup/             side panel: connect, sign in, fill, review, resume pick
src/content/           injected on demand: text, profile, matcher, options,
                       job, scan, fill, account, workday, submitted,
                       review, main (panel.js draws the review in the
                       side panel), page-panel (the panel and its icon
                       on top of the page)
test/                  unit tests, fixtures, browser runs
```

The content scripts read a page's fields (`scan`), match each to your data
(`matcher`, `options`, `profile`), fill what is safe (`fill`) and hand the
review to the side panel (`review`), which draws it (`panel`). `job` finds the company and title for tracking;
`submitted` watches for your own Submit and the page that confirms it.

The scan also reads what forms draw in their own way: a drop-down drawn as a
plain box (`role="combobox"` with no input inside) is a list; checkboxes in
one `fieldset` or `role="group"` are one question, named by the group; a
list named only "Select" or "Search" is named by the question above it; and
month, day and year boxes carry the question above them.

The service worker changes a session storage value it read (each tab's
resume pick, pending submits, tracked links) inside `locked(key, ...)`, so two
messages handled at once can't both read the old value and lose one change.
Use it for any new read-modify-write of a storage key, and never nest two
calls for the same key (it would wait on itself).

## Publish to the Chrome Web Store

`npm run package` checks the manifest (name, description and version
limits, every file it names, no remote code) and writes
`dist/hireloop-extension-<version>.zip`, holding only `manifest.json`,
`LICENSE`, `icons/` and `src/`. Upload that zip in the developer dashboard.
Every field to paste (listing text, single purpose, permission reasons, data
use, reviewer test steps) is in `store/LISTING.md`. The graphics are in
`store/assets/`, rebuilt by `node extension/store/make-assets.mjs`
(`store/README.md`). The privacy policy is `PRIVACY.md`; the listing links to
it on GitHub. Never edit `version` by hand: Release Please raises it in `manifest.json`,
`package.json` and `package-lock.json` with the rest of HireLoop, and each
GitHub Release attaches the zip (`docs/releases.md`). The package script stops
if `manifest.json` and `package.json` disagree.

Keep the permissions as they are: `activeTab`, `scripting`, `sidePanel`,
`storage` and `tabGroups` (it names Auto Apply's tab group), plus `https://*/*`, needed for the job sites Auto Apply opens, and the
optional `http://*/*`, asked at run time for a server on plain `http`.
A new permission, a content script declared in the manifest or a host
permission added to the required ones makes the Store review slower and needs a
new line in `store/LISTING.md`.

## Test

```sh
cd extension
npm install
npm test             # node --test: matcher, options, profile, job, fill, panel, submitted, no-remote
npm run lint         # syntax check of every script
CHROME_PATH=/path/to/chromium npm run test:browser
CHROME_PATH=/path/to/chromium npm run test:queue     # Auto Apply end to end
CHROME_PATH=/path/to/chromium npm run test:e2e
CHROME_PATH=/path/to/chromium npm run test:personas   # resume to filled form, 8 people x 8 sites
npm run test:workday-live -- https://<company>.wd5.myworkdayjobs.com/...   # a real Workday, by hand
CHROME_PATH=/path/to/chromium npm run test:live-forms -- <out-dir> https://<posting> ...   # real postings, no stack
CHROME_PATH=/path/to/chromium npm run test:ollama     # the same with a real local Ollama model
CHROME_PATH=/path/to/chromium npm run demo [out-dir]  # the recorded app tour (video + screenshots)
npm run film:capture, film:render, film:finish        # the animated film: frontend/docs/demo-film.md
```

- `test/*.test.js` are unit tests that run in jsdom against the HTML in
  `test/fixtures/`. The fixtures are hand-written forms in the style of each
  hiring system, plus harder ones: React with react-select, a six-step
  Workday form, a page with nested shadow DOM and delayed sections, and
  frames. `greenhouse-react.test.js` bundles the React Greenhouse copy with
  esbuild and fills it in jsdom, so it runs without a browser.
- `test:browser` (`test/browser/run.mjs`) loads the unpacked extension in
  Chromium against a stand-in API and fills the fixtures. Use Chromium or
  Chrome for Testing: branded Chrome no longer loads unpacked extensions from
  the command line. The test copy of the manifest grants the local hosts up
  front, because a test cannot answer Chrome's permission prompt. When a
  check reads something that appears a moment later (a frame's size, a
  button's text), it waits with `until` rather than reading once: the
  on-page panel's host is on the page before its frame is laid out.
- `test:queue` (`test/browser/queue.mjs`) drives Auto Apply end to end: a
  stand-in API that keeps a queue like the server, fixture pages in the
  style of Greenhouse, Lever, Workday, Ashby and SmartRecruiters, and a
  stand-in Auto Apply page running the web app's own client
  (`../frontend/src/lib/autofill-extension.ts`, bundled with esbuild). It
  checks Start, the fill states the server gets, failed jobs, a Workday
  step, Show, Remove, a tab you close, top-ups, your own submit, the
  Submitted notice outside the queue, sign-out, and that nothing was
  submitted for you. CI runs it in Playwright's Chromium
  (`.github/workflows/extension-browser.yml`).
- `test:e2e` (`test/browser/real.mjs`) runs against a running Compose stack.
  It creates an applicant through the API, signs in through the side panel, fills
  every fixture and checks each field, the resume bytes, that nothing was
  submitted, tracking, token refresh, sign-out, the sign-in brake and a
  stopped API.

- `test:personas` (`test/browser/personas.mjs`) runs against a running stack
  too. It uploads each resume of `backend/data/reading_set_personas/` (eight
  made-up people, PDF and Word) so the stack reads it, saves each person's
  Application answers, signs the extension in as them and fills mock
  hiring-system pages: Greenhouse (plain and React with an education block),
  Lever, Ashby, a multi-step Workday, a Taleo-style table form, an iCIMS form
  in a frame, and a page built from web components (shadow roots, a
  controlled box, a formatting phone box, a state combobox, a date input, a
  contenteditable cover letter). Every field is checked against what the
  resume and answers say, so a miss is the reading's (its "saved" line) or
  the fill's. `PERSONAS`, `SITES`, `REPORT` narrow it or save the results.
- `test:ollama` (`test/browser/ollama.mjs`) is for your own computer: it
  starts the stack's Ollama, pulls `MODEL` (default `qwen3.5:4b`), restarts
  the API on it with `RESUME_MODEL_WAIT_SCALE=WAIT_SCALE` (default 6), scores
  the model's resume readings against the answer keys, then runs
  `test:personas` with `DRAFTS=1`, which also drafts one written answer per
  person and checks it names something from the resume and none of their
  contact details.
- `test/browser/live.mjs <https URL>` fills one live job page with a fresh
  test applicant on a running stack and prints each field and the panel. It
  never presses anything on the page and blocks every request to the job
  site that is not a GET or a read-only GraphQL `query` (Ashby loads its job
  and form that way; every `mutation`, such as a saved value or an upload,
  stays blocked), so nothing is sent. `ALLOW_UPLOAD=1` lets the site store
  the test applicant's resume file, as it does when a person picks one (an
  upload or file request; anything naming submit or apply stays blocked):
  without it Ashby shows "failed to upload". Use it only on a posting's public form;
  on Ashby, open the posting's `/application` URL. `PROXY` sets a proxy,
  `SHOT` the screenshot path. On Windows, where Node resolves `localhost` to
  IPv6 only, set `HIRELOOP_API=http://127.0.0.1:8000`: the side panel still gets
  `localhost`, the one host the extension may reach.

- `test:live-forms <output folder> <posting URL>...`
  (`test/browser/live-forms.mjs`) fills real postings with a made-up
  applicant and needs no Docker or running stack. It opens each posting on
  its form page, fills it, and writes `<n>.json`, `<n>.jpg` and
  `blocked.txt`. Only GET, HEAD, OPTIONS and a read-only GraphQL `query` (one
  holding no `mutation` or `subscription`) go out. A page's other fetch or
  XHR is answered with an empty reply, anything else is stopped, WebSockets
  are closed and the page's service workers are off, so nothing is submitted
  or uploaded. GET requests do go out, so whatever a fill types into a search
  box reaches that site; the applicant is made up. The empty reply matters:
  Paylocity reloads the whole page on any failed fetch, which threw the fill
  away.
- `test/browser/batch.mjs <jobs.json> <output folder>` runs a list of real
  postings through Auto Apply in test Chrome against a running local stack,
  with a fresh test applicant. `jobs.json` is a list of
  `{"id": "<job id on the stack>", "system": "<name for the files>"}`.
  It queues five at a time, waits up to 150 seconds for each group, and
  writes `<n>-<system>.json` (the tab's state, the fields filled, the
  required ones left blank, and filled ones the page lost), a
  `<n>-<system>.jpg` screenshot, `summary.json`, and `blocked.txt`. Like
  `live.mjs`, it blocks every request to a job site that is not a GET, HEAD,
  OPTIONS or a read-only GraphQL `query`, so nothing is submitted or
  uploaded. Environment: `CHROME_PATH` (Chromium or Chrome for Testing),
  `HIRELOOP_API` (the API, default `http://127.0.0.1:8000`), `PERSONA`
  (`citizen`, `student` or `canadian`: which saved work answers the
  applicant has; default `citizen`) and `MAILPIT` (the stack's mail catcher,
  for a stack that wants the signup confirmed: the script opens the
  confirmation link it finds there).

- `demo` (`test/browser/demo.mjs`) records the narrated demo
  tour at 1920x1200 (`screencast.mjs`, needs ffmpeg), with the side panel
  beside the page while the extension works, against a running stack (with
  Local AI turned on and a pulled
  model): a resume uploaded and tailored, Auto Apply filling the real
  postings `DEMO_POSTINGS` names, a drafted answer, and the Tracker. It
  blocks every request that would send data to a job site and never presses
  Submit. Setup and model waits are cut; `DEMO_TTS_PYTHON` and `DEMO_TTS_MODELS` add a local voice.
  `frontend/docs/demo-video.md` has the steps. `live.mjs` takes `RECORD` (an .mp4) to
  film a fill on a real posting, page and side panel side by side.
- `test:workday-live <Workday posting URL>` (`test/browser/workday-live.mjs`)
  is the real Workday check, for your own computer with the stack running.
  It opens a Chromium window with the extension signed in to your HireLoop
  (`HIRELOOP_EMAIL` and `HIRELOOP_PASSWORD`, or sign in in its tab). You
  apply as you would: sign in or create the account, Apply Manually, Save and
  Continue. The script never touches the job site; it starts the fill on
  each account page and step, and saves a screenshot, the step's field
  shapes (ids, automation ids, labels and marks, never values) and a
  `report.txt` to `OUT`. Stop before Submit unless you mean to apply.
  Workday saves each step as a draft application at that company, as it does
  when you apply by hand. No Chromium? `npx playwright-core install
  chromium`, or set `CHROME_PATH`.

Optional settings for `test:e2e`: `STUB_LLM_HOST` with `SCOUT_BASE_URL`,
`SCOUT_MODEL` and a small `AI_AUTOFILL_CAP` in `selfhost/.env` route drafts
through a stand-in model (`test/browser/stub-llm.mjs`) that records prompts,
so you can check no identity reaches it. `JWT_EXPIRY=90` in `selfhost/.env`
and the test checks a refresh. `HIRELOOP_COMPOSE` (the absolute path of
`selfhost/docker-compose.yml`) lets the test stop and restart the API.

## License

MIT, see `LICENSE`.
