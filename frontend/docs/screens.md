# Screens

How each screen in `frontend/src/app` behaves and the rules that matter when you change it. One short section per screen. Read the section before you edit a screen. Look and tokens are in `design.md`. Motion is in `motion.md`.

Terms: a **hiring system** (Greenhouse, Workday, an ATS) hosts **company job boards**, which list **job postings**. HireLoop's `/jobs` is "the Jobs page". A **stage** is one of In Progress, Applied, Interviewing, Offer, Rejected. The **experience bank** is where a user's resume facts live, once.

## Route map

| Group | Routes |
| --- | --- |
| Seeker shell `(seeker)` | `/home`, `/jobs`, `/search`, `/jobs/[jobId]`, `/jobs/[jobId]/tailor`, `/applications`, `/applications/[jobId]`, `/calendar` (hidden, see Calendar), `/auto-apply` (the queue), `/auto-apply/info/[section]`, `/auto-apply/answers`, `/experiences`, `/resumes`, `/resumes/[resumeId]`, `/resumes/uploaded/[id]`, `/cover-letters`, `/profile`, `/passwords`, `/settings/*`, `/help`, `/inbox` |
| Auth, outside both shells | `/login`, `/login/reset-password`, `/login/new-password`, `/signup`, `/signup/choose-account-type`, `/signup/check-email`, `/onboarding/applicant`, `/connect/claude`, `/extension-setup` |
| Company shell | `/company/*` (see "Company screens"), `/coming-soon` while it is hidden |
| Admin | `/admin`, `/admin/scrape-health`, `/admin/resume-reading` |
| Dev only | `/design-kit/*` (the design kit, see `design.md`) |

Inherited and inert: the landing pages (`(landing)`: home, `features/[slug]`, pricing, blog, demo, `docs/mcp`, help-center, privacy, terms, download), `/uninstalled`, `/admin/fill-health` and `/admin/fill-reports`. They come from the upstream code. They are not part of HireLoop's self-hosted product. Do not extend them. Leave them alone or delete them in a cleanup of their own.

`src/proxy.ts` sends `/company` and `/onboarding/company` to `/coming-soon` while the business side is hidden. Delete the page and the redirect together if the business side ships.

## Rules every seeker screen follows

- The top bar holds the page's title, which is the one h1. A page under a section (a job, a resume, an application) draws its own h1 and the bar shows a plain line.
- Every seeker page stops at `max-w-dashboard` (1440px) and starts at the same left edge beside the rail. The Jobs page and a posting's own page read one posting at a time, so they take the narrower `max-w-feed` column. Applications has no cap: its list is a table that scrolls sideways.
- Every choice a server read depends on lives in the URL. A choice the page can draw itself (a view, a range, a span) moves the query in place through `<ShallowRouting>` (`motion.md`).
- Every write asks first or offers Undo in a toast. An error shows where the user acted.
- Every route group has `loading.tsx` (a skeleton in the page's own shape), `error.tsx` and `not-found.tsx`.
- Dates print in the viewer's own time zone in the browser (`local-time.tsx`), never the server's.
- Archived features stay in the code behind a flag. Flags that are off today: `INBOX_LIVE` (`inbox/live.ts`), `CALENDAR_LIVE` (`calendar/live.ts`), `PRICING_LIVE` (`(landing)/pricing/live.ts`), `SCOUT_LAUNCHER_LIVE` (`(seeker)/layout.tsx`), `ASK_SCOUT_LIVE` (`components/scout/scout-buttons.tsx`), `FILL_WITH_SCOUT_LIVE` (`components/scout/live.ts`). Flip the flag instead of rebuilding.

## Jobs page (`/jobs`) and `/search`

- `/jobs` is one list with a **Sort** dropdown in its filter row. **Best Match** (`?sort=match`, the default) scores the jobs the filters keep against the user's experience bank, best first (`GET /jobs/recommended/{id}`, same filters as `GET /jobs`). With an empty bank, and for a company account (the API answers 403), it shows newest first under the same filters, below a prompt to fill the bank. **Newest** (`?sort=newest`) is the plain feed. Old `?view=all` opens Newest and `?view=recommended` opens Best Match (`readSort`).
- **Saved preferences apply on a fresh visit only.** A bare `/jobs` draws Best Match with the saved filters in the same response, then writes that exact address into the address bar in place (`jobs/canonical-url.tsx`, a shallow replace). After that the URL is the truth, so Clear All clears instead of bringing the saved filters back. Do not turn this into a `redirect()`: it cost the sidebar link two round trips and a blank panel.
- **All Filters stays short:** a list longer than about ten options is a `SearchPicker` (Location, Role, Job Site), not chips, and a lone switch goes under More (Raymond, 2027-01-01).
- **Default Sort** (All Filters, Jobs page only) is the order an address with no `?sort=` opens in, Best Match or Newest (`jobs/default-sort.ts`). It is a cookie, as the Jobs page's view is, so it stays with the browser and needs no API. Clear All leaves it alone, and the row's Sort changes one visit only.
- **Location is one search box and Distance** (the Location menu and All Filters, `jobs/location-search.tsx`; Raymond asked for this, 2027-01-01). It finds cities, states and countries; never split them into boxes of their own. Up to 10 US cities, picked from the suggestions, share one distance: City Only, 10, 25, 50, 100 or 200 miles (`?near=New York, NY&miles=25`). A state is general and a city specific: picking New York City unticks New York State, and ticking the state takes the city off. Cities are not saved with Job Preferences, and the phone apps do not have them yet (`../../docs/search.md`, "City and Distance").
- **Show AI Training Gigs** (All Filters, off by default) adds `?ai_training=true`. Without it the API leaves out AI trainer, rater and survey gigs (`../../docs/job-pipeline.md`). A company's own page always lists them, so the choice is not drawn there (`gigsHidden` in `jobs/all-filters.tsx`).
- A filtered list with no jobs offers **Clear Filters**, which lands where the row's Clear lands (`sortHref(sort, NO_FILTERS)`).
- **The Jobs page reaches back two weeks.** An older job stays in the database but is not listed (`../../docs/job-pipeline.md`). Date Posted, in All Filters, narrows it to Past 24 Hours, 3 Days, Week or 2 Weeks (`?posted_within=`, `jobs/filter-query.ts`).
- **A saved or applied job is not on the Jobs page.** It is on the Tracker. The API leaves out every tracked stage, and the browser drops a job the moment the user saves it, marks it applied or tailors for it (`jobs/feed-stages.ts`). Save's toast says "Saved to your Tracker." with View and Undo. A card for a job the user tailored for shows a Tailored chip.
- **Job Type and Experience Level never overlap.** Job Type is the kind of job (Internship, Full-Time, Part-Time, Contract). Experience Level is how much experience it asks for (Entry Level / New Grad, Experienced). Every internship counts as entry level in the API (`filter_levels`). A job that states no level is in neither option. An old `?experience=student` reads as Internship (`withLegacyStudent` in `jobs/filter-query.ts`).
- The filter row is built from the shared table parts (`components/filter-controls.tsx`, `field-facet.tsx`, `all-filters-dialog.tsx`): dropdown filters, an All Filters panel, Clear, Sort. A search's own filters show as chips.
- **Two views, Cards and Split.** A switch changes the view at once, in the browser. Cards is the wide feed card. Split is a rail of compact cards on the left and the open job on the right, at most 86rem wide and centred. The compact card is one list item with one text edge: a 40px logo, a title of up to two lines, company, place and work style, pay, type and age, Save at the top right and the match as a 48px ring at the right end (`jobs/compact-job-card.tsx`). A fact the posting does not state closes up. Under 26rem of card the title takes up to three lines and the ring sits under Save. The job list has no scrollbar.
- `/search` has the same Cards or Split choice under the same names. It shows `?q` in the bar's field (`search/query-field.tsx`, a client component, since the layout never gets searchParams). How a query is read is in `../../docs/search.md`.
- **Saved Searches** (`jobs/saved-searches.tsx`, the bookmarks button at the end of the Jobs page's filter row) keeps the filters under a name (`saved_searches`, at most 30 each) as the address's own query. Picking one replaces the filters and keeps the order. A name used before replaces that search.
- Load More continues whichever order drew the list. The list the user last saw is kept in sessionStorage (`jobs/shown-list.ts`) so the Split rail and Back find it. A list older than 60 minutes is fetched again.
- **Several openings of one job are one card** (#729, `jobs/openings.ts`). When a board lists one job several times (same company, board, title and place, one posting per opening or office), the Jobs page, /search, Best Match and a company's page draw one card, for the first opening they meet, with **4 Openings** by its age. It opens the openings, each with its date and posting number, and each opens its own page, where Apply, Save and Not Interested act on that one posting. The postings stay separate in the database, and the API still pages and counts them one by one (`backend/app/queries/jobs/openings.py`), so "Show 128 jobs" counts postings. An opening that leaves the page (saved, applied, not interested) leaves the count; when it was the card's, the next loaded opening becomes the card. The rail beside a job's page and Swipe on the phones still list each opening.
- Not Interested on a card, or on a job's page, skips the job the way Swipe's left does (`swipePass`), so it leaves the Jobs page, search and the matches. The message has Undo. It is not drawn on a job that is queued or applied.
- **Keyboard shortcuts** (`components/keyboard-shortcuts.tsx`, on the Jobs page, search results, a job's page and the Tracker): J and K move between cards, `/` goes to the search and `?` lists the keys; on jobs, S saves, A opens Apply and X is Not Interested. They do nothing in a field, a menu or a dialog (`isBusy` in `lib/shortcuts.ts`, which Swipe uses too), and the list has a switch that turns them off. A card joins with `data-shortcut-row`, a button with `data-shortcut`. A never queues a job: on an Auto Apply job it opens the menu of ways to apply.

## Companies (`/companies`, `/companies/[key]`)

- `/companies` lists every company with a job on the Jobs page: logo, name and open job count. A search box matches part of a name; sort by Most Openings (default), Name or Newest; 48 a page, with numbered page links (first, last and two each side of the current one, `components/page-links.tsx`). Company names with no Latin letters or digits are not listed.
- `/companies/[key]` shows the logo, name, website and open job count, then **Possible Connections** (the people you imported who work there, recruiter, alumni and team-page searches and contacts named in its newest postings; with no import, a link to import them), then its openings with the Jobs page's cards, filter row and Load More. No Sort and no split view. Saved and applied jobs are not listed.
- The company name on a job page and an application page links here.

## Job posting page (`/jobs/[jobId]`)

- The id is the job's UUID. `GET /jobs/{id}` answers 404 for a closed, a company's own, or a missing job. That is the page's not-found.
- A click anywhere on a card opens it through a hidden layer. The title is the real link that keyboards and screen readers reach. The card does not lift on hover: a card under the sticky header lifted into it and was cut off.
- **Possible Connections** show in the Overview, before and after applying. Tabs are **Overview** and **Company**. Benefits, How to Apply and About the Company come last, folded. Section headings are 20px at weight 600.
- The page shows the match once (the rail's tile), the facts, the description, Tailor My Resume (reads "Tailored Resume" once one exists), Auto Apply, Ask Scout (hidden by its flag) and **Apply Now**.
- **Apply Now puts the job In Progress on the Tracker** at the click (`jobs/use-start-applying.ts`), and so does Apply Manually. The job leaves the feed once the Did You Apply? dialog closes, not before, since its card holds the dialog.
- **With the extension connected, nothing asks "Did You Apply?"** (`lib/ask-if-applied.ts`, Raymond's call, 2026-12-27): the extension records the resume and the submit, and the page follows the job's stage. **I Already Applied** in the job's ⋯ still opens the dialog.
- **Without it, every Apply Now opens one dialog** that explains the next step and then opens the posting's own apply page. Below md, Apply Now comes first.
- **ATS Score** sits under Key Requirements: pick a resume (the primary one by default), press **Check ATS Score**, then **Get AI Suggestions** for the model's advice (`components/ats-score/ats-score-panel.tsx`, `../../docs/ats_score.md`). The number never comes from the model.
- **Similar Jobs** ends the page: up to four close, open jobs (`similar-jobs.tsx`). It loads last, and is not drawn when none is close.
- **Marking a job applied** moves it to Applied on the Tracker with an Undo toast.
- In the Split view only, the rail of jobs sits on the left (`jobs/layout.tsx`, `jobs/jobs-rail.tsx`). It stays mounted and scrolled while the user opens one job after another. A job opened from the Cards view or Home is the page alone, with Back. Tailor draws no rail.

## Home (`/home`)

Sign-in lands here. On a computer it fits one screen without scrolling (the user asked, 2026-12-25): a row of short number tiles, then Top Matches beside the profile and Activity. Keep a new part inside that height. A taller window is filled: Top Matches shows a sixth, seventh and eighth row where each fits, and both columns stretch to the page's foot (`home/top-matches-frame.ts`). Narrower pages stack.

- The bar title is the greeting ("Good Evening, Alex", from the user's clock; `(seeker)/greeting.tsx`). Below sm it is "Hi, Alex" with the full line as its `title`.
- A range switch (`home/range-switch.tsx`, shallow) sets the span the numbers cover. The numbers count the user's applications and matches. **Excellent Matches** counts scores of 80 and up.
- **A follow-up suggestion** shares the range switch's row, one application at a time, so it adds no height (`applications/follow-ups.tsx`, below).
- **An unfinished profile** shows a reminder in that same row, in place of the follow-up suggestion, until a phone, a location, one link, work authorization and visa sponsorship are saved (`home/unfinished.ts`). Self-identification is voluntary and never counts. Finish opens the first missing one. Remind Me Later hides it for 3 days and Never Show for 400, the longest a browser keeps a cookie. The cookie holds the account's id, so another account on the same browser still gets the reminder, and Sign Out, which clears local storage, does not bring it back.
- **Top Matches** lists the five best-scoring open jobs, up to eight on a tall window (View All opens the rest) (`GET /jobs/recommended/{id}/home`), best first, with no score floor: a thin bank can score every job Weak, and the best weak ones are still where to start. Each row is the compact card's content in a row: logo, title, company in ink, then grey facts (place, work style, type, pay, only where the posting states them) and age. The match is the ring pill with its tier ("81% Excellent Match").
- **Profile** (`home/profile-card.tsx`) shows the photo, name, headline, email, phone, location and one link, each missing one as an Add link, an **Unfinished** badge with a count while any basic above is missing, with **Edit** opening `/profile`. The sidebar's last row, **Profile**, opens it too (taken out 2026-12-25, back 2026-12-27, Raymond's call), and so does the account menu.
- **Activity** is a daily streak: a heat grid over the range. A filled day opens that day's applications.
- **No app promos on Home** (Raymond, 2026-12-28): the landing page already offers the desktop app and the extension. `/desktop` redirects to `/download`, which has the installers for Mac, Windows and Linux (`lib/desktop-app.ts`), which link to the newest GitHub release under fixed names.
- Next Up, Up Next and Waiting are archived. Their code stays (`next-up-hero.tsx`, `up-next.tsx`, `waiting.tsx`); a note in `home/page.tsx` says how to bring them back.
- Home reuses the tracker's stage colours and `matchColor()` (`design.md`, Colour).

## Applications, called the Tracker (`/applications`)

- The name on screen is **Tracker** (sidebar, bar title, tab, "Back to Tracker"). The URL and folder stay `applications`. Say "the Tracker" in copy.
- Each stage has one colour and one icon (`(seeker)/stage-colors.ts`). The glyph carries the colour and the label stays ink.
- The page is a **list** (default, Raymond, 2026-12-31, after a day on the board; a table that scrolls sideways), a **grid** of wide cards and a **board** (`?view=board`), switched through the shared views control. There is no progress bar. Every choice (view, filters, sort, group, search) is in the URL. A link to one stage, or to the applications with no resume recorded, names `view=list`: only the list can select a missing resume.
- **Jobs of one company with the same title say what differs** (`applications/same-title.ts`), in every view and the calendar's job picker: the place, else the posting day, else Posting Closed, else the job ID from the apply link, adding facts only until no two read alike. Employers post one title several times (Meow had three "Software Engineer" postings), and the rows could not be told apart. Never change the stored title for this: it is the employer's. Titles take two lines in List View and Card View.
- **The board** has one column per stage in `STAGE_ORDER`, In Progress first. **In Progress is every job not applied to yet** (`applications/tracker-stage.ts`): saved, started with the extension, queued in Auto Apply or waiting on the user there. The API keeps those stages apart (`storedStage`), because the Save button, Auto Apply's queue and Remove need them. The Tracker had a Saved column until 2026-12-15; the user found the board too full. An old `?stage=saved` link opens In Progress. The stage filter picks the columns, search and the other filters narrow the cards, and Sort orders them inside a column. A saved job whose posting closed stays in In Progress with Posting Closed and Remove, and cannot be dragged. Each card opens its application on click. A card is compact (tile, title, company, then date and match on one line; the title takes at most two lines, and a long one that ends in parentheses shows that ending on its own second line, since two jobs at one company can differ only there: `applications/card-title.ts`; the whole title shows on hover) and carries the stage menu on touch screens only (the user's call, 2026-12-23). A mouse drags a card (native drag and drop, no library) to any other column. The move shows at once, saves through the stage menu's action, toasts with Undo, and on a failed save the card goes back. The strip scrolls sideways inside itself, never the page. A mouse wheel over it scrolls the page: `shared-ui/base.css` stops scroll bounce on every scroll box, and a box that scrolls only sideways must keep `overscroll-behavior-y: auto`, or it swallows the wheel. A keyboard changes the stage on the application's page.
- The list is a table with a frozen Job column (logo, role and company), Status, dates, match ring, resume and more. Other cells are plain text. A saved job whose posting closed is the only row that says so. The table can be arranged as a Notion table: Table Settings, Group By.
- The filter row matches the Jobs page's: search, Status, Company and other dropdowns, All Filters, Sort, Clear.
- **The stage changes from the Tracker itself** through each row's stage menu. An in progress job cannot go back to it. For a form the user started, the application's page shows a **Continue Application** button that opens the form, "Not Submitted Yet", and **Answers So Far**, what the extension has saved from the form.
- **A quiet application gets one follow-up suggestion**, here and on Home (`applications/follow-up.ts`): in Applied for the days chosen in Settings > Notifications (14, 0 is off), at most 90, with no event added or dated since it was sent. Add Follow-Up opens Create Event; Write Note opens a fixed text to edit and copy, and nothing is sent; Dismiss settles it for good, and so does copying the note.
- Rows are picked with a select box, in the list and on the board, where the box in a column's header picks the whole column. While any is picked, a selection bar covers the filter row: "N selected", **Status** (Undo moves each back to its own stage) and **Delete** (a trash glyph, at any stage, Raymond, 2026-12-30). Delete asks first and has no Undo: the application goes with its events and answers. Escape or Select All clears the pick. The grid has no boxes.
- Application dates are real dates (`tracker.ts`), printed in the viewer's zone. They link to the Calendar only once it comes back.

### Application page (`/applications/[jobId]`)

- Its job half is the job page itself. Back names the page that opened it.
- **Tabs sit under the job's header**, for every stage: Progress, Events, Answers, Interview Prep (while Interviewing), Job Description, Connections. Each is a `?tab=`; Progress has none.
- **Progress is the home.** One line in the stage's tint says where the application stands: the stage menu, the applied or added day, whether the posting is open, the resume sent. Then the notes, then Events, Answers and Connections in short, each with View All. Keep that line one line: as a card with a timeline and stat tiles it took the whole first screen (Raymond, 2026-12-31).
- **Events** holds the whole timeline, **Apply By** (until applied) and Interviews & Dates, where events are added and deleted. Apply By saves on a pick and says so in a toast with Undo.
- **Answers** holds Key Information (short facts such as name, email and salary), Files (the resume and cover letter the form took) and the rest of the answers, marking the ones HireLoop AI wrote.
- **Connections** holds Possible Connections with the links that find more people, before and after applying. The company name links to its company page when it has one.
- **Job Description** is the posting. For a closed one, or one HireLoop has no page for, the match score shows here.
- **Suggested stage changes from Gmail** sit over the Applications Tracker's list (`email-updates.tsx`), only while some wait: the job and its new stage, the email's sender, date, subject and deciding sentence, Move to and Dismiss. One press each. A suggestion the user already made by hand is left out, and a job with one waiting gets no follow-up suggestion (`../../docs/email_tracker.md`).
- **Interview Prep** is a tab while the application is in Interviewing (`interview-prep.tsx`): likely questions with the words of the posting each comes from, the user's own experiences that answer it (each a link to `/experiences`), the written answers they sent, and questions to ask. A story is always the bank's own text: the model only picks it (`../../docs/ai-models.md`, "Interview prep"). Nothing is written before the press.
- Dated events (Assessment, Interview, Offer, Rejection, Follow-Up) are added by hand and show on the application's timeline (and the Calendar, once it comes back).
- Each application names the **sent resume** it went out with (`../../docs/sent_resume.md`). With one, the cell is View Resume. An application sent with none recorded shows **Select** instead, and its own page has **Select Resume** or **Change Resume** (`applications/pick-sent-resume.tsx`). `?resume=none` lists the applications with none recorded; Replies by Resume links there.
- **The link back to the application** is the job's apply link, in a new tab: the list's Application column, **Open** on a card, and **Open Application** on the page once applied. It shows for a closed posting too, where the employer's site may say the job is gone.

## Calendar (`/calendar`)

Hidden while it does not work (`CALENDAR_LIVE`, `calendar/live.ts`): no sidebar row and no line that points to it. The page stays at `/calendar`, unlinked. What it shows when it comes back:

- Shows every application's dates: the user's **Apply By** (until applied), the posting's **Closes** date where it has one (until applied), **Applied**, and the events Assessment, Interview, Offer, Rejection, Follow-Up. Saved dates are left out on purpose: forty saves would make forty entries.
- Each kind wears its stage's colour and its own glyph (`KIND_STAGE`, `KIND_ICON`).
- `?view=` is Month, Week or Agenda (two weeks). `?date=` anchors the view. `?app=` opens the application in a detail panel with a link to its own page.
- Without `?date=` the view opens on the viewer's today, which the server cannot know. So the views render in the browser behind a placeholder (`calendar-view.tsx`, `useHydrated`). A move through time is shallow and slides the way time went.

## Inbox (`/inbox`, archived)

Reading Gmail for the Inbox is a planned feature (`../../docs/email_tracker.md`). Every screen that shows or promises emails hides behind `INBOX_LIVE`: the Tracker's "emails need a look" line, the Inbox page and its nav row stay off until the flag turns on. Built already: stages beyond Applied, hand-added dated events and the Inbox page. Sending notification emails from the user's own Gmail is built: it is connected in Settings > Integrations (below).

## Auto Apply (`/auto-apply`)

Auto apply runs through HireLoop's own Chrome extension (`extension/`). Its top-bar title is "Auto Apply". A row of tabs, **Queue** and **Swipe** (`auto-apply-tabs.tsx`), shows once the user turns Swipe on in Settings > Experimental Features.

- **Queue** is one table in the Tracker's frame (one white card, grey headings, rules between rows): **Up Next**, the user's jobs waiting or needing them. Live Activity (the run history) is archived, its code kept (`live-activity.tsx`; the note in `(queue)/page.tsx` says how to bring it back).
- Jobs join the queue from a job's Auto Apply button or Up Next's Add Jobs. The header holds no primary button: page headers keep their top right for a view switcher.
- Each queued row has a **Start Applying** button in its Status cell (and in its ⋯ menu) that opens that one job. To start several, a user picks Up Next rows and presses Auto Apply, which opens the batch in the extension (up to five tabs). The toast says so, or says why not (`auto-apply/opened-note.ts`). Tabs already open stay as they are, and the user is never taken to a tab.
- Each row's actions are one ⋯ menu, the same three items on every row, and an item does only its own action. Remove works on every row. The Resume cell says View, and Change Resume is in the ⋯ menu. A tab closed without submitting reads "Tab Closed, Not Submitted". A posting that closed reads in ink, never red: red is for Rejected and failed fills.
- **Auto Apply asks once before it runs** (`auto-apply/permission.tsx`): a dialog says how it works and lists what the user allows. A job's Auto Apply and Add Jobs ask before they queue anything, so Not Now leaves the job out. Jobs already queued hold, and a notice over the queue offers Turn On Auto Apply. With permission the extension creates accounts, signs in, fills every step and, with **Submit for Me** on (Settings > Auto Apply, on by default), submits, answers HireLoop AI wrote included. A job it can't finish shows Needs You and one notification in the bell, which opens the queue. It always ticks terms, privacy-policy and data-processing boxes, with no setting, never one that states a fact about the user, and the application page lists them under Boxes Ticked for You. One line over the queue says whether it submits, with a link to change it.
- **Swipe** (`/auto-apply/swipe`, experimental, off until ticked on): the phone apps' deck, one match at a time, drawn as a stack of cards as wide as the page (`swipe/swipe-card.tsx`) with the next two peeking behind. A card shows the company's logo, the match score, the title, pay (or Pay Not Listed), a chip for each fact the posting states (`swipe/card.ts`), up to four Why It Fits reasons, the posting's own description (beside the facts on a wide window, under them on a phone; read by `swipeDescription` as each card joins the stack) and View Full Job, a popup with the whole description and a link to the job's page. Right (a drag or a quick flick from anywhere on the card but that link, Queue or the right arrow) queues it, left (Skip or the left arrow) skips it (a held arrow or a shortcut such as Alt+Left does neither), Undo takes back the last one. On a phone the title sits beside the logo, so the facts fit a 375 by 667 screen. A drag tilts the card and fades in a Queue or Skip stamp; a swiped card flies off. With reduced motion it neither tilts nor flies. The card's height follows the window, so it and the three round buttons fit without scrolling; a short card scrolls its facts. Opened by its address while off, it says how to turn it on.
- An extension-missing notice (`extension-notice.tsx`) points to `/extension-setup`.
- **Written Answers** (`/auto-apply/answers`) lists the written questions the queued jobs ask, to answer before a batch. **Add to Claude** (`write-with-claude.tsx`) shows there while the user's Claude is not connected. It opens Claude's Add Custom Connector dialog with HireLoop's MCP address filled in (`src/lib/claude-connector.ts`). Claude then signs in through `/connect/claude`, and the user's own Claude writes the batch's essay answers.

### Application Info (`/auto-apply/info/<part>`)

What only auto apply uses. It is the third tab of Documents, whose sidebar row stays lit on it (Raymond asked for it there, 2026-12-26). Its address stays, since the extension and older links open it. It works as Settings does: a side menu (`components/side-nav.tsx`) beside one part at a time. Parts are Answer Bank and Files (`info/sections.ts`).

- Work Authorization, Self-Identification and Application Answers moved to My Profile on 2026-12-12. Their old addresses (`/auto-apply/info/work-authorization` and the rest) forward to each card on `/profile`.

- Each card is an open form with Settings' **Save row** under it. Save is off until something changes. Discard puts the saved answers back. Nothing saves on a pick, since these answers go into real applications.
- Self-Identification stays closed until Show.
- Unsaved changes are guarded as in Settings (`unsaved.tsx`): leaving the page asks "Discard Your Changes?" in a bar under the cards, and opens the part the changes are on first.
- The **Answer Bank** (`/auto-apply/info/answer-bank`) holds reusable answers to written questions. The server decides what enters it. The extension reads it whole.

## My Profile (`/profile`)

The user as an employer would see them. White cards on the grey ground, two columns from `@4xl/main`.

- Left: the identity card (96px photo, name, headline, Edit Profile, which links to Settings' Personal Details, then home location and school facts). The school is the primary resume's latest one; the latest of every resume shows only when the primary resume lists none or no resume is primary (`shownSchool`, `lib/school-year.ts`).
- Right: Contact & Links, **Job Preferences** and **Top Skills** side by side where they fit, then the application answer cards, then three whole-card link cards: Resumes, Experiences, Application Info. The link cards show no counts, to avoid an API read on every visit.
- **Application answers** (`profile/answer-cards.tsx`): Work Authorization, Application Answers (address, links, how you heard, availability and the rest) and Voluntary Self-Identification. Each is an open form with Settings' Save row; nothing saves on a pick. Under the general answers, **By Site** holds the answers for one site only, a row for each site (`SITE_QUESTIONS` in `lib/autofill-answers.ts`; Workday so far). `unset` there is the choice shown while nothing is saved, and only shown: "Have you worked here before?" has none, because HireLoop once answered No for people who never chose (2026-12-31). Every row has an id from its title (`#section-answers-workday`), and a link to it opens the row; the extension's Edit links use these (`EDIT_AT` in its `profile.js`), so a renamed row needs both changed. Self-Identification stays closed until Show. Leaving the page with an unsaved edit asks "Discard Your Changes?" (`auto-apply/info/unsaved.tsx`, with `root="/profile"`). The extension reads the same answers through the API, so nothing changed for it.
- The page is a server page around a client screen. The school row, the two cards and the answer cards stream in under their own `<Suspense>`, so the identity card never waits for them.
- Job Preferences shows what onboarding saved and Settings edits: roles, job type, workplace, experience, locations, start and pay. A row shows only when set.

## Experiences (`/experiences`)

The experience bank. It is the only place resume facts are edited. Every resume, match and written answer reads it.

- **Layout.** One toolbar held at the top: search, **Add Experience** (a menu of sections and Add a Section) and the **resume filter** (All Experiences by default, or one resume's entries). Under it a side menu lists every section with its count and lights the one in view, beside the section cards and Skills. Below `@4xl/main` a row of section links replaces the menu. A click on a section glides to its card.
- **One card per section, always** (Header, Education, Experience, Projects, Leadership, Skills, Awards, Certifications, plus custom sections). **Custom sections** are named by the user, Entries or Lines, five per owner (`../../docs/custom_sections.md`).
- Each upload owns its own entries and skills (`../../docs/bank_by_resume.md`). The All view shows copies once. Add saves into the picked resume.
- **Editing is two levels.** An entry is one row (`EntryRow`) with its dates and pencil. The pencil opens a dialog form. Skills edit in a dialog too. Clear All empties a section after asking.
- An entry warns what a resume would miss. Deleting one confirms with how many built resumes show it. Bullets show their original wording only. A bullet moves by its handle, and a bullet box grows with its text.
- Field rules: a school's end is its Graduation Date. A project has no Location, lists its tools, and its second field is Context.
- **Skills Your Saved Jobs Ask For** (`missing-skills-card.tsx`) sits under Skills for every resume pick, since it reads the whole bank, and never during a search: the skills two or more saved jobs ask for and the bank does not show, each opening its jobs. It reads stored keywords only, says how many saved jobs have none, and always says to add a skill only if the user has really used it. One press adds one skill; never add an Add All. Hidden when it has nothing to say.
- **Import** reads an uploaded resume into the bank (`import-card.tsx`, `?import=1`). The upload is scanned whole, and an import replaces what the upload owned. The user confirms the reading before it is saved (ADR 0005). Fill With Scout is off by its flag.
- A group wears one icon. Glyphs beside group labels only inform, so they are `ink-meta` (`design.md`).

## Documents: Resumes (`/resumes`) and Cover Letters (`/cover-letters`)

Documents is one sidebar row with three tabs, **Resumes**, **Cover Letters** and **Application Info** (`resumes/document-tabs.tsx`). The bar title is "Documents" on all three. **Experiences** is its own row under it, with the same header and no tabs (Raymond asked for the row back, 2026-12-26). Jobs is one row the same way, with the tabs **Jobs** and **Companies** (`jobs/jobs-tabs.tsx`). The user asked for a shorter sidebar (2026-12-25). A row of tabs heading a page has a rule under it and a short divider between tabs (`TabLinks`, `ruled`). Leave 24px under it when a `FeedHeader` follows: its ground takes 24px back, and with 16px it hid the underline.

### Resumes

- **One list holds every resume**, built and uploaded, laid out like the Tracker: search, **Generate Resume** and the List / Grid switch, then filters: **Type** (Uploaded, Generated, Tailored), **Sort**, Clear, All Filters, and in the List Table Settings with Group By (Type or None; None is the default).
- **A type is a kind, not a status, so it takes no colour.** It is a grey glyph and a word (`TypeLabel`).
- Rows are picked, and a bar acts on them. Every change to either list reloads both. The whole card opens the resume editor. Rename is one form in every list. A tailored resume shows its job as the Target Job.
- **Generate Resume** opens the **New Resume** dialog with two ways: **Start From Your Experiences** (a duplicate check, a steps dialog, then the editor) and **Upload a Resume**. Uploads cap at five, and the option is off with the reason at five. Uploads refuse duplicates.
- While a resume is read, `ResumeUploadDialog` covers the page with a loading bar and can't be dismissed (Resumes, Experiences, a job's resume picker). An upload fills only empty profile fields, so when the new file is the primary resume and differs from the profile, Review Personal Info opens by itself.
- **What Changed in Your Experiences** (`components/experience-changes.tsx`) opens after an upload that added, updated or removed an entry or a skill: here, in a job's resume picker, and in onboarding when it changed something the user already had. Experiences lists the same in its import card. An upload that changed nothing opens nothing. It opens before Review Personal Info, never with it.
- An upload fills the experience bank. A built resume is a row drawn as an upload's is.
- **Replies by Resume** (`reply-table.tsx`) sits under the list, hidden until a job is applied to (`../../docs/sent_resume.md`). It is here and not on the Tracker because it compares resumes, and the Tracker's table already fills its page.

### Uploaded resume page (`/resumes/uploaded/[id]`)

An upload's own page. Back, then the editor's title row: the file name (renamed in place), a star (primary), Uploaded date, **Download** (the page's one filled button) and a trash that asks first. Under it the PDF shows in the browser, and under that the **ATS Score** card, scored against a job posting the user pastes.

### Cover Letters

Two parts, read in parallel (`cover-letters/page.tsx`) and failed apart: if one read fails that part shows Try Again and the other still draws.

- **The library** (`letter-library.tsx`, calls in `lib/letter-actions.ts`, rules in `lib/letters.ts`; API `/applicants/{id}/letters`). Header actions: **Upload** (.pdf, .docx, .txt), **New Letter** (type or paste, kept as Your Own) and **Write for a Job**. Filter: All, Uploaded, Written by HireLoop (Local Model or Your Claude), Your Own; plus a search. A row opens `LetterDialog`: view, **Edit** (name and text), **Set as Default**, **Copy**, **Delete** (asks first) and Download as PDF, Word, Text, or Original File (uploads only). Downloads go through a server action as base64 into `saveFile`.
- **Write for a Job** (`write-letter-dialog.tsx`): pick a saved or applied job (`listLetterJobs`, the tracker's own read), or paste a company, title and posting text; pick the writer (Local Model or My Claude, starting as Settings > AI Models says) and optionally a letter to start from. With Local Model, an optional **Word Limit** (100 to 800, `WORD_LIMIT`) is sent as `max_words`; empty means 300 to 400 words. A local model answers with the letter; My Claude makes a **pending** letter.
- **Pending and failed.** A pending letter shows "Waiting for your Claude. Open Claude and run 'Answer my HireLoop questions'." and, while any letter is pending, the list reads again every 4 seconds (`POLL_MS`). A failed letter shows the API's error. Neither can be edited or downloaded. If a refresh fails the list keeps what it had and the notice says it could not refresh.
- **Written Answers** (`cover-letters.tsx`) is the older list under the library: the cover letters HireLoop wrote as written answers on applications, in the Resumes table's frame (Job, Status, Date Written, Copy), with a search. A row opens the letter read-only with Copy and Open Application.
- **A job page's Write Cover Letter** (`jobs/[jobId]/write-letter-button.tsx`) calls generate with the job's id and the user's own writer setting, then a toast offers View, which opens `/cover-letters?letter=<id>` (the page opens that letter on arrival).

## Resume editor (`/resumes/[resumeId]`)

- **The ATS Score card** sits under the editor: a tailored resume is scored against its own posting, any other against a posting the user pastes (`../../docs/ats_score.md`).

- **The page is the PDF itself** (ADR 0002). The render response's PDF is drawn with pdf.js on one canvas per page, never an HTML copy. Each box in the response is a button laid over its line in percent of the page, so targets follow the canvas at any width. The editor draws before the PDF compiles, so edits never wait for the compile. `../../docs/live_page.md` has the plan for the live page.
- **The page is its own outline.** Hover a section heading, an entry or a bullet to get its controls. Click a line to type in it: Enter saves, arrows move, Undo reverts. The Sections panel is optional. Edit and Add share one entry form, drawn beside both layouts, so they work whichever panel is open.
- **Toolbar views** open as a side panel: Sections (the outline, Header first), Format Options, Add Experiences (saved entries to reuse), Cut From Resume, Download and the assistant. Below xl the panel floats over the page instead of docking, since there the page is the work.
- **Sections** list the printed groups. A move is made there. A bullet keeps its place on or off, and a skill shows its name once. Which bullets show and their order are per resume. The text is the bank's, so an edit shows on every resume.
- **Format Options**: fonts, size, spacing and layout, as sliders that stop only at the API's values and commit once when released. Reset Formatting puts them back.
- **Fit to One Page is the API's** and cuts one item at a time (`../../docs/cut_to_one_page.md`). Download gives PDF or Word and keeps nothing (`../../docs/sent_resume.md`).
- An upload fills the header's empty fields. The Additional Line is one free text line.
- **Phone layout** has the desktop's two rows. The phone editor renders in a portal to `<body>` and is sized to `window.visualViewport`. Do not draw a full-window layer inside a page: pages are container-query blocks, so `fixed` is fixed to the page area, not the window.
- Back returns to the page that opened the editor (`(seeker)/back-link.tsx`).
- The Getting Started walkthrough is in `editor-walkthrough.md`.

### Tailor (`/jobs/[jobId]/tailor`)

Design in `../../docs/tailor_resume.md`. The user picks a resume and the missing keywords to add. One click rewrites and saves the posting's tailored resume, with no proposals to accept and no Done step. Opened from "Tailor My Resume" on a job page.

- Each step names its job in one line under the title (logo, "Title · Company", a link to the posting).
- The review step has a slim header: Back, "Review Changes · Step 3 of 3", Finish. Finish opens **Your Resume Is Ready** with "Saved to your Tracker."
- The review uses the editor's page, outline and a Suggestions panel. The editor marks each change and reverts it. A move or an edit of a changed line drops its suggestion.

## Scout panel

Scout, the job assistant, lives in `components/scout/`; its brain is the repo's `scout/` package (`scout/CLAUDE.md`). One chat per tab in a module store. The panel docks beside the page, never over it, and the page does not get squeezed (`motion.md`). A page can take it over (the bank's intake, the resume editor's assistant), which widens it to 448px. Escape or its X closes it and returns focus to the launcher.

The launcher, Ask Scout and Fill With Scout are off by their flags, so Scout has no way in on its own pages today. The resume editor still takes the panel for its toolbar views. The built-in local model is Ollama.

## Applicant onboarding (`/onboarding/applicant`)

A wizard of one-question pages, outside both shells. A 50/50 screen: the question on the left and a live mock of the user's Jobs page on the right (`onboarding-form.tsx`, `preview-panel.tsx`). Below lg the right half is hidden and the question column is centred at 672px.

- **One question per page, and no page scrolls.** Order: Role, Job Type, Start Date (only when Internship is picked), Experience Level, Where (workplace), Location (skipped when Remote is the only workplace), Pay, Resume, Authorization, Sponsorship, Contact, Links (`steps.ts`, `skippedPage`). Every page fits 1440 x 800 and 1366 x 680. Under 760px of height the `short` variant tightens it.
- **Role shows every field without a search** (`popular-roles.ts`): ten tiles from tech to nursing and teaching, then **Show More Roles** adds more, such as law, science and media. Only that press may make the page scroll. The tiles keep the API's order in each set, Software Engineer first and then the most open postings. A new tile needs a row in `preview-jobs.ts`, which `popular-roles.test.ts` checks.
- **A skip means the user is unsure, not done.** Every question page has **Not Sure Yet** (`UNSURE_PAGES`). It clears the answer, which on the Jobs page means every option.
- Every page has an address, `?step=<slug>`. A progress bar and the buttons sit in the footer. Dropdowns never run under the footer.
- **The preferences are the Jobs page's filters**, so what onboarding saves is what the Jobs page opens on.
- **Resume step**: asks "Do you have a resume?" first. An upload is scanned whole and the reading is drawn as the Experiences page draws a bank. The user confirms the reading before it saves (ADR 0005). An upload stays the file alone and goes on to the next question, with no copy and no editor (Raymond, 2026-12-26). On a built resume the editor's walkthrough opens.
- **A saved resume is not asked for again**: the step opens on the account's newest upload or untailored built resume (`saved-resume.ts`, read on the server, so a reload keeps it), with Replace Resume. Before a save, "Yes, I have one" is kept in the tab's draft (`draft.ts`).
- **"Where do you live?" needs an answer** (`livesSomewhere`), since applications ask for it: Continue stays off while it is empty, and Find Jobs sends the user back to it. Once a resume filled the fields, Contact and Links say so under their own headings, never each other's.
- The voluntary self-identification is not asked here. It lives on My Profile.
- The last page's **Find Jobs** saves the answers, then opens `/jobs`.

## Auth screens

`/login`, `/signup`, `/signup/choose-account-type`, `/signup/check-email`, `/login/reset-password`, `/login/new-password`. They use the auth frame (`components/auth-frame.tsx`, `auth-card.tsx`, `grid-frame.tsx`), outside both shells. Signup goes through the API so the account type lands in `app_metadata` (`../../docs/auth.md`). Email sign-in and reset need the self-hosted Supabase's mail (Mailpit in the Compose stack) or SMTP. Google sign-in is optional and needs its own client configuration.

## Connect Claude (`/connect/claude`)

The consent page for HireLoop's MCP server. The user's own Claude app signs in through it with `?request=<id>`. It names the client, says what Claude may do (read the next application's questions, posting and experience; save answers that fill into open tabs; write on the user's own Claude plan; HireLoop never submits), then **Allow** (primary) and **Deny**. Either returns the browser to Claude. A finished sign-in or a company account shows the API's message instead of the buttons. Signed out, it goes to `/login?next=...` first. The server side is `backend/app/connector/` (`backend/CLAUDE.md`).

## Extension setup (`/extension-setup`)

Where **Add to Chrome** goes until `NEXT_PUBLIC_EXTENSION_INSTALL_URL` names a Chrome Web Store listing. A short numbered guide: unzip it, turn on Developer mode, load the folder, pin it, connect and fill. The card at the bottom downloads the newest release's `hireloop-extension-<version>.zip` from GitHub (`latestExtension` in `lib/update-check.ts`; with `UPDATE_CHECK=off`, this build's own version). It says the extension is connected only when the extension itself answers. The page has no account buttons or Claude card (Raymond, 2026-12-28). `/onboarding/applicant?step=extension` leads a finished seeker to Home with no message: the old "installed" toast said so without asking the browser (taken out 2026-12-28, Raymond's call). The extension answers only after Connect, so an added one that is not connected reads as not seen. Change the steps when the extension's change.

## Settings (`/settings`)

- **Settings is always a modal** with eight sections, each with its own address: `/settings/personal`, `preferences`, `notifications`, `integrations`, `ai`, `security`, `auto-apply`, `experimental`. Bare `/settings` opens Personal Details.
- From the account menu it opens over the current page (`(seeker)/@modal/(.)settings`, an intercepting route) and closing goes back. A hard load opens it over Home. Escape, the close button and a click outside close it.
- The modal opens before its sections have read: Personal Details and Job Preferences stream in their own `<Suspense>`. There is no `loading.tsx` for the modal, since one drew a second modal and backdrop.
- **Every section is drawn when the modal opens and stays mounted** (`settings/sections.tsx`), so switching is instant and an unsaved edit survives a visit to another section. The nav moves the address with `history.replaceState`, so one Back leaves the modal.
- **Nothing saves on a flip** (Raymond, 2026-12-31). A switch or a pick in Notifications, Auto Apply's Submit for Me and Experimental Features waits (`useStagedSetting`) until Save Changes in the bar at the modal's foot; Discard puts it back. Closing with unsaved changes, or opening Google, asks "Save Your Changes?" in a card over the modal (`SaveQuestion`): Save Changes, Discard, or X to keep editing. A new setting uses `useStagedSetting`, never a save of its own. Steps that ask on their own act at once: Auto Apply's permission, Google sign-in, Disconnect and AI Models' buttons.
- A form's own **Save and Discard** (Personal Details, Job Preferences) sit in a bar pinned to the foot of what scrolls.
- `/settings/notifications?turn_on=codes` goes straight to Google for Fill Verification Codes From Gmail, which older extensions open, and ends on Integrations. Where Google is not the next step it only shows the switch, so a link can never turn it on by itself.
- The dialog's title, Settings, is the h2 and each card's title is an h3.
- **Personal Details**: photo, name, headline, contact. **Job Preferences**: roles, type, workplace, locations, pay. **Notifications**: every switch, in Raymond's order (2026-12-31): Follow-Up Suggestions, Application Submitted, New Matches, Needs Your Input, Errors, Employer Replies. Fill Verification Codes From Gmail sits under Submit for Me in **Auto Apply** (Raymond, 2027-01-01), and Notifications links to it, because installed extensions up to 0.19.0 still open Notifications. A switch that needs Gmail shows Connect until Gmail allows it, which opens Integrations. **Integrations** holds the connection itself, first in the list (`integrations/gmail-card.tsx`, actions in `lib/gmail-actions.ts`), and says what it is for: on the live site only verification codes; on a self-hosted server also application emails, by app password or Google (`../../docs/gmail-notifications.md`). Both sections read one status (`notifications/use-gmail-status.ts`), so Disconnect shows in both at once. Each row has one short line; what HireLoop reads and keeps is on the privacy page (`/privacy#gmail`), never in the card (Raymond's call, 2026-12-28: too much text). The app password form stays behind Use an App Password while Google sign-in is offered. Also in **Integrations**: Google Calendar (`integrations/calendar-card.tsx`, `../../docs/google-calendar.md`), which says Not Set Up where the operator has it off and asks before Disconnect, the Claude connection, and Your LinkedIn Connections (`settings/integrations/linkedin-connections.tsx`, `../../docs/connections.md`). **AI Models** (`settings/ai/`, actions in `lib/ai-actions.ts`, design `../../docs/ai-models.md`): who writes answers and cover letters (Local Model or My Claude), short suggestions on which to use, the **Turn On Local AI** switch (off by default; off, only the switch shows), why nothing can be picked when Ollama is down or has no model (with a one-click download of the suggested one), Ollama's state, installed models with Use, the recommended list by hardware tier with Download and live progress, any other Ollama model by name, and, first on the page, **Connect Your AI**: one Copy Prompt button each for Claude and ChatGPT. The prompt holds every step (Claude's holds the token too) and is never shown, and there are no written steps on the page (Raymond's call, 2026-12-28: too wordy). The extension panel links here and has the same two buttons. **Security**: password and account. **Auto Apply** (`settings/auto-apply/`, actions in `lib/auto-apply-settings-actions.ts`): Auto Apply, off until the user agrees to the same question the queue asks, and Submit for Me, on until turned off. **Experimental Features** (`settings/experimental/`): features still being tried, each off until ticked on; the first is Swipe.

## Password Manager (`/passwords`)

The sign-ins the extension made on hiring systems' sites, and the ones the user saved by hand (`(seeker)/passwords/password-manager.tsx`, actions in `lib/site-accounts-actions.ts`, API `backend/app/routers/site_accounts.py`). The top bar names it.

- **Each sign-in is its own card** (2026-12-12, "the separation between passwords is not noticeable"): the site's icon from the stack's logo cache or its initials, name and address, the email with Copy, the password as dots with Show and Copy, Edit and Remove, and when it was last filled and last shown. A hiring system's host (`acme.wd5.myworkdayjobs.com`) is rarely a domain a posting names, so most cards show initials.
- **Add Password and Edit are one dialog.** A blank password on Add makes the server create a strong one, shown once in the new card. Edit keeps the site and, left blank, the saved password.
- **Search** filters by name, site address or email, every word in any case (`passwords/filter.ts`). Passwords are never searched.
- **The list never holds a password.** Show and Copy read one from the API on request (rate-limited, audited). Never log one.

## Company screens (`/company/*`)

The business side is hidden behind `/coming-soon`. The code exists: `/company` (dashboard), `/company/jobs` (list), `/company/jobs/new` (composer), `/company/jobs/[jobId]` and `/edit`, `/company/applicants`, `/company/profile`, `/company/settings`.

- The company shell is docked: a full-width bar with a corner cell over a full-bleed panel. Its pages follow the seeker's width and title rules (`design.md`, The two shells).
- `lib/job-actions.ts` saves a job (a save over someone else's is a 409, since it sends the `updated_at` it loaded) and pauses, resumes or closes it. A Pause or Resume says how it went in a toast, with Undo when done and the API's reason plus Retry when it fails.
- **Edit Profile is disabled with a Coming Soon badge**: there is nothing to save to.
- The two list screens share `company/table.tsx`, a TanStack Table shell. **It is TanStack v9, and nearly every shadcn data-table example online is v8**: v8's `useReactTable` and `getCoreRowModel()` options do not exist, features and their sort and filter functions are registered in `tableFeatures`, and cells render through `<table.FlexRender />`. Read the guides shipped in `node_modules/@tanstack/react-table/skills`, not a blog post.
- There is no audit log. A log of system activity belongs under `/admin`.

## Admin screens (`/admin/*`)

**Admin** (`/admin`, from the profile menu) lists the users with search, the waitlist (Waiting, Approved, Declined) and the admins, and links to the pages below. A row opens to its details with Make Admin or Revoke Admin (main admin only) and Delete Account, which asks in a dialog.

**Stats** (`?tab=stats`, `admin/stats.tsx`, `GET /admin/stats`) shows Online Now and Jobs in Progress, then a chart a day for daily active users, new users, applications filled and sent, failures and fields left to the user, over 7 or 30 days, a table by hiring system and the same days as a table. Totals only, never who. The numbers sat above every tab until the user asked for them in the charts (2026-12-26). Daily active users come from `daily_counts` (`active`), so they start on the day of the upgrade.

**Feedback** (`?tab=feedback`) lists what people sent from **Send Feedback** in the profile menu, New or Done, with who sent it. The Admin row's count in the profile menu adds new feedback to waiting requests.

For accounts the API marks as admins. **Scrape Health** shows the scraper's runs by day and the failed reads by reason, for the period the title row sets (held in the address). Its **Boards by Hiring System** card counts the boards read and names why the others are not: the site asks bots to stay out, it is closed to the public, unreachable, gone or too large. Its **Jobs from Public Lists** card counts the open jobs only Simplify, SpeedyApply, coawp, CareerKernel or Jobright gave: a job a board read also found counts as the board's. **Resume Reading** shows, for each uploaded resume, whether a model or the rule-based parser read it, and answers first whether models are reading at all.

## What's New

The confetti icon beside the **?** (from sm up) and What's New at the foot of the phone's slide-out menu open one window, up to 40rem tall (`(seeker)/whats-new.tsx`) over the page, laid out like Settings: the releases by date and headline on the left (under the content on a phone), the picked one on the right, the newest first. Each has at most five changes from `src/lib/whats-new.json`, a title and a sentence or two (the first title is its headline), and its bug fixes in a list of their own (Raymond, 2026-12-30). Raymond wanted a small changelog, not a blog post, and turned down one long list. The Release workflow writes that file (`../../docs/releases.md`). It replaced the idea of a popup after each release (Raymond, 2026-12-28), so nothing records who has read it.

## Help (`/help`)

Guides to the pages, adding the Chrome extension and filling a form. The **?** beside the bell opens it on every page (from sm up), and so does Help at the foot of the phone's slide-out menu. Neither has a row in the account menu (Raymond, 2026-12-30). `/help#extension` is where Home's extension suggestion goes until `NEXT_PUBLIC_EXTENSION_INSTALL_URL` is set; then both offer the Chrome Web Store.

**Send Feedback** is a popup (`(seeker)/feedback-dialog.tsx`), not a page. The account menu and Help's last card open it over the page the user is on. Closing it keeps what was typed until the page is left. The old address, `/feedback`, forwards to `/help?feedback=1`, which opens it; keep that forward for old links.
