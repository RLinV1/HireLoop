# android-app Specification

## Purpose

The Android companion app: swiping on auto-apply matches (right queues, left
skips) and statistics on the applicant's applications. It never fills or
submits an application. Notes: `android/CLAUDE.md`.

## Requirements

### Requirement: A right swipe queues a job for auto apply

The Android app SHALL deal the applicant's auto-apply matches as cards, best first, and a right swipe SHALL queue the job on the top card for auto apply. The app SHALL NOT fill or submit any application.

#### Scenario: Right swipe on a match

- **WHEN** the applicant swipes right on a job they have no application for
- **THEN** the job is queued for auto apply and the next match is shown

#### Scenario: Server unreachable

- **WHEN** the applicant swipes and the server can't be reached
- **THEN** the card comes back on top with a sentence saying the server couldn't be reached

### Requirement: A left swipe skips a job for good

A left swipe SHALL save the job as skipped, so the matches never show it again. A job that already has an application past saved SHALL keep its stage.

#### Scenario: Left swipe on a match

- **WHEN** the applicant swipes left on a job they have no application for
- **THEN** its application is skipped and later matches leave it out

#### Scenario: Left swipe on a queued job

- **WHEN** the job is already queued
- **THEN** it stays queued

### Requirement: Plain http works for a single-word home server name
The app SHALL count a single-word server name, such as "nas", "hireloop", "fdnas" or "my_server", as a private network: `http://` to it is accepted, and the name typed with no scheme gets `http://`. A single word that is only a number, or a hexadecimal one, SHALL NOT count, since it can be a public address. The IPv6 private ranges SHALL count only for an IPv6 address, so a name that starts with "fc" or "fd" is read as a name.

#### Scenario: A home server's name
- **WHEN** the user enters "nas:8000"
- **THEN** the address becomes "http://nas:8000"

#### Scenario: A number that is a public address
- **WHEN** the user enters "http://134744072", which is 8.8.8.8
- **THEN** it is refused and `https://` is asked for

#### Scenario: A name that starts with fd
- **WHEN** the user enters "http://fdnas:8000"
- **THEN** the address is accepted as "http://fdnas:8000"

#### Scenario: A name with an underscore
- **WHEN** the user enters "http://my_server:8000"
- **THEN** the address is accepted as "http://my_server:8000", as on iPhone and desktop

### Requirement: Undo takes back the last swipe

The app SHALL offer Undo for the last swipe that changed a job's stage, even after later swipes that changed nothing. Undo SHALL take a queued job out of the queue, or a skipped job back to no application, and put its card on top. Swipes SHALL reach the server in order, and Undo SHALL wait for every swipe before it. When the server can't be reached, Undo SHALL stay to try again; when it refuses, Undo SHALL go with its reason.

#### Scenario: Undo a right swipe

- **WHEN** the applicant swipes right and presses Undo before the extension starts the job
- **THEN** the job leaves the queue and its card is on top again

#### Scenario: Undo without the server

- **WHEN** the applicant presses Undo and the server can't be reached
- **THEN** the card stays out of the deck, Undo stays available, and a sentence says the server couldn't be reached

#### Scenario: Two fast swipes

- **WHEN** the applicant swipes right and then left before the first write is done, then presses Undo
- **THEN** the first job stays queued and the second job's skip is taken back

#### Scenario: A swipe that fails after one that worked

- **WHEN** the applicant swipes right, then swipes left while the server can't be reached
- **THEN** the second card comes back on top, and Undo still takes the first job out of the queue

### Requirement: Statistics come from the applications list

The app SHALL show how many jobs the applicant applied to in total and in the last 7 days, how many are queued, need them and are in progress, the share that heard back and the share that reached an interview, applications per week for 8 weeks, and the count at each stage. A saved job SHALL count as In progress, as the web app's Tracker shows it, and there SHALL be no Saved row.

#### Scenario: Rates with no applications

- **WHEN** the applicant has applied to nothing
- **THEN** the rates show no value instead of 0%

#### Scenario: An application in progress

- **WHEN** the extension filled a job's form and the applicant hasn't submitted it
- **THEN** Statistics counts it under In progress

#### Scenario: A saved job

- **WHEN** the applicant has one job saved and one started
- **THEN** Statistics shows two In progress and no Saved row

### Requirement: The app talks only to the server its user typed

The app SHALL accept an `https://` address anywhere and an `http://` address only on a private network, SHALL check that the address answers as a HireLoop API before sending a password, and SHALL follow no redirect. An address typed with no scheme SHALL get `http://` on a private network and `https://` anywhere else.

#### Scenario: Plain http to a public address

- **WHEN** the applicant enters `http://api.example.com`
- **THEN** the app refuses it and asks for `https://`

#### Scenario: A home address with no scheme

- **WHEN** the applicant enters `192.168.1.20:8000`
- **THEN** the app uses `http://192.168.1.20:8000`

### Requirement: The HireLoop tab shows the whole website

The Documents and Profile tabs SHALL show the HireLoop website in an in-app view each, opened on its Resumes and Profile pages, from which every page of the web app is a link away. The views SHALL only show pages of the website's own origin and SHALL open any other link in the phone's browser. The website's address SHALL come from the API's `web_url`, read as the API's host when `web_url` names the server's own machine, and the user SHALL be able to type another.

#### Scenario: A link to an employer's form

- **WHEN** the applicant taps a link to a page on another site
- **THEN** the page opens in the phone's browser, not in the app

#### Scenario: A self-hosted default website address

- **WHEN** the API at `http://192.168.1.20:8000` names `http://localhost:3000` as its website
- **THEN** the Documents tab opens `http://192.168.1.20:3000/resumes`

### Requirement: The swipe deck keeps to the Jobs page's dates

The deck SHALL deal only jobs the Jobs page lists (posted in the last two weeks) and SHALL offer the Jobs page's Date Posted choices: Past 24 Hours, Past 3 Days, Past Week and Past 2 Weeks. A new choice SHALL deal a new deck.

#### Scenario: Past 3 Days

- **WHEN** the applicant picks Past 3 Days
- **THEN** the deck shows only matches posted in the last 3 days

### Requirement: A saved session survives a server that can't be reached

When the app opens with a saved session and the server can't be reached, the app SHALL keep the session and show why, with Try again (which opens the account with no password) and Sign out. When the server refuses the session's refresh token, the app SHALL go back to sign-in once, saying the session ended. A network failure SHALL be shown as one plain sentence, never the network library's own words, and an answer the app can't read SHALL be shown as an error, never close the app.

#### Scenario: Server off at launch

- **WHEN** the applicant opens the app with a saved session and the server can't be reached
- **THEN** the app shows that it can't reach HireLoop, keeps the session, and Try again opens the tabs once the server answers

#### Scenario: Session ended at the server

- **WHEN** the server refuses the app's refresh token while the app is open
- **THEN** the app shows the sign-in screen with "Your session ended. Sign in again."

#### Scenario: A page that isn't the API's answer

- **WHEN** the server's address answers with a web page instead of the API's JSON
- **THEN** the app shows an error sentence and keeps running

### Requirement: The swipe deck takes the Jobs page's filters

The swipe deck SHALL offer the Jobs page's filters, deal only matches that fit them, and keep them on the phone across launches. A filter that takes its choices from the server SHALL list the server's own. Salary SHALL offer only the pay units the picked job types are paid in, a minimum and a maximum. Any choice within a group SHALL match, and the groups SHALL combine.

#### Scenario: Remote only

- **WHEN** the applicant picks Remote under Filters
- **THEN** the deck is dealt again with only remote matches, and says so when there are none

#### Scenario: Filters after a relaunch

- **WHEN** the applicant picked filters and opens the app again
- **THEN** the same filters are on and Clear all deals every match again

#### Scenario: One state

- **WHEN** the applicant picks a state under Location
- **THEN** the deck is dealt again with only matches in that state

#### Scenario: A minimum yearly pay

- **WHEN** the applicant picks Yearly and $80k+/yr under Salary
- **THEN** the deck is dealt again with only matches that list pay reaching it

#### Scenario: Hourly pay and a full-time job type

- **WHEN** the applicant picked an hourly minimum and then picks only Full-Time
- **THEN** the hourly minimum is dropped, as the Jobs page offers only yearly pay for full-time jobs

#### Scenario: Auto Apply Supported

- **WHEN** the applicant opens Filters, or the phone kept Auto Apply Supported from an earlier version of the app
- **THEN** no Auto Apply Supported choice is offered or kept, since every match the deck deals is one auto apply can fill

#### Scenario: A typed role

- **WHEN** the applicant types "C++ Developer" under Other Roles
- **THEN** the deck is dealt again with only matches for that role

### Requirement: The Android deck's filters come from the server's shared list

The app SHALL draw the filters the server's shared list has, in its order, and skip a kind it can't draw. The app SHALL use the last list it read, else the one it came with, when the server can't send it.

#### Scenario: A choice the website gained

- **WHEN** the server's list has a choice the app was built without
- **THEN** Filters offers it with no new version of the app

#### Scenario: A server with no list

- **WHEN** the server is older than the shared list
- **THEN** Filters offers the list the app came with

### Requirement: Sign out leaves nothing of the website behind

Sign out, on the Profile tab, SHALL end the website tabs' own session at the website (`POST /api/sign-out` with their cookies, giving up after 5 seconds), remove the app's downloads that have not finished, clear the website tabs' cookies, web storage and cached pages, and end their in-app views. Sign out SHALL finish even when the website can't be reached.

#### Scenario: Signing in again after Sign out

- **WHEN** the applicant signed in to the website in the Documents tab, signs out of the app and signs in again
- **THEN** the Documents tab shows the website's sign-in page

#### Scenario: The website's session ends at the server

- **WHEN** the applicant signed in to the website in a tab and signs out of the app
- **THEN** the website is asked to end that session, and a copy of its cookies no longer signs in

#### Scenario: The website is off

- **WHEN** the applicant signs out while the website does not answer
- **THEN** Sign out finishes at once and the app shows the sign-in screen

### Requirement: A saved session this phone can't read starts at sign-in

The app SHALL leave its data out of cloud backups and phone-to-phone transfers. When the saved session can't be decrypted on this phone, the app SHALL clear it and open at sign-in, and signing in SHALL save a new session.

#### Scenario: A session copied from another phone

- **WHEN** the app's saved session holds keys this phone's Keystore can't open
- **THEN** the app opens at sign-in instead of crashing, and signing in keeps the user signed in from then on

### Requirement: The app follows the phone's dark mode

The app SHALL draw with the website's dark palette when the phone is in dark mode and its light palette otherwise, and the website tabs SHALL tell the website the phone prefers a dark color scheme when it does.

#### Scenario: A phone in dark mode

- **WHEN** the phone is in dark mode and the user opens the app
- **THEN** the app's screens are dark, and the website in the Documents tab sees `prefers-color-scheme: dark`

### Requirement: The deck's cards show the company's logo from the user's server

A card SHALL show the company's logo when the user's HireLoop server keeps an icon for the company's website, and the company's first letter otherwise. The app SHALL fetch logos only from the user's own server, without the session's token, and SHALL ask again after a minute for a logo whose load failed.

#### Scenario: A company the server has an icon for

- **WHEN** the top card's company has a website whose icon the server keeps
- **THEN** the card shows that icon in place of the company's letter

#### Scenario: A company with no icon

- **WHEN** the company has no website, or the server has no icon for it
- **THEN** the card shows the company's first letter

#### Scenario: A short drop in the connection

- **WHEN** a logo's request fails because the connection dropped, and a card for that company shows more than a minute later
- **THEN** the app asks for the logo again

### Requirement: An Android card names the posting's site

A card in the Android app SHALL name where the posting came from and the site its application link opens, in the website's words, and nothing when the server names no site it knows.

#### Scenario: A Greenhouse posting

- **WHEN** a match on Greenhouse came from the company's own job board
- **THEN** its card says "Company Job Board · Greenhouse" beside when it was posted

#### Scenario: A posting from a public list

- **WHEN** a match on Greenhouse came from Simplify's list
- **THEN** its card says "Simplify · Greenhouse"

### Requirement: Swipe is the main screen of four tabs

The signed-in app SHALL open on Swipe and SHALL have four bottom tabs, in this order: Swipe, Auto Apply, Documents and Profile, the same as the iOS app.

#### Scenario: Signing in

- **WHEN** the applicant signs in
- **THEN** the swipe deck shows with no tab pressed, and the four tabs are under it

### Requirement: The Auto Apply tab holds its settings and the statistics
The Auto Apply tab SHALL show the switches of the website's Settings > Auto Apply (Auto Apply and Submit for Me), with the website's words and as the server keeps them, and show the statistics under them. A change SHALL save at once and SHALL send only the switch that changed, so the server keeps every other setting. Turning Auto Apply on SHALL first show how it works and what the person allows, and SHALL save nothing until they agree.

#### Scenario: Turning Submit for me off

- **WHEN** the applicant turns off Submit for Me on the Auto Apply tab
- **THEN** the server keeps it off, and every other setting stays as it was, one changed on the website a moment ago included

#### Scenario: A server older than the settings

- **WHEN** the signed-in server has no Auto Apply settings to read
- **THEN** the swipe deck shows, and the tab bar reads Swipe, Auto Apply, Documents, Profile

### Requirement: Turning the phone and Back keep the user in place on the four tabs

Turning the phone SHALL keep a website tab's page as it was, without reloading it. Back on any tab but Swipe SHALL go to Swipe instead of closing the app, once a website tab has no page to go back to.

#### Scenario: Rotation on the Documents tab

- **WHEN** the applicant turns the phone while a website page is open
- **THEN** the same page stays open in the same in-app view

#### Scenario: Back on Auto Apply

- **WHEN** the applicant presses Back on the Auto Apply tab
- **THEN** Swipe is shown and the app stays open

### Requirement: A card leaves the deck once and comes back in view

The top card SHALL fly out once, the way the first drag, button press or TalkBack action asked, and a press SHALL apply only to the card it was made on. A card the app puts back on top, after a failed swipe or Undo, SHALL be drawn in the middle of the deck.

#### Scenario: Two asks at once

- **WHEN** the top card is asked to go right and left before it has moved
- **THEN** only it leaves, to the right, and the card under it stays

#### Scenario: A fast failure

- **WHEN** a swipe fails before the next frame is drawn
- **THEN** the card is shown in the middle of the deck, not where it flew out to

### Requirement: TalkBack can queue and skip the top card

The top card SHALL offer TalkBack two actions, Add to the auto-apply queue and Skip this job, which do what the right and left swipes do. TalkBack SHALL NOT read the card under it.

#### Scenario: Queue with TalkBack

- **WHEN** a TalkBack user picks Add to the auto-apply queue on the top card
- **THEN** the job is queued and the next card is on top

### Requirement: A new deck waits for the swipes on their way

A new Date Posted or filter choice SHALL deal its deck only after the swipes already made have reached the server, so a job just swiped is not dealt again.

#### Scenario: Filters changed during a slow swipe

- **WHEN** the applicant swipes right and changes the filters before the server has answered
- **THEN** the new deck leaves out the job just queued

### Requirement: An Auto Apply switch shows what the server kept

The Auto Apply tab SHALL save one switch at a time, and a read of the settings that started before or during a save SHALL NOT change the switches, nor SHALL a read that a newer read overtook, as on iOS. A save still on its way at sign-out SHALL change nothing shown.

#### Scenario: A slow read and a quick tap

- **WHEN** the tab opens on a slow server and the applicant turns Submit for me off before the read comes back
- **THEN** Submit for me stays off

#### Scenario: A double tap

- **WHEN** the applicant taps a switch twice while its save is on its way
- **THEN** one save is sent

#### Scenario: Two reads out of order

- **WHEN** the tab opens twice and the first read comes back after the second
- **THEN** the switches show the second read's settings

### Requirement: The Android app looks again when it comes back to the front

When the Android app comes back to the front, an empty deck with no load or swipe on its way SHALL load matches again, and the Auto Apply tab, when it is showing, SHALL read its statistics and switches again. Cards still on the deck SHALL stay as they are.

#### Scenario: Back after seeing every match

- **WHEN** the applicant saw every match, leaves the app, and opens it again later
- **THEN** the deck asks the server for matches without a press of Check again

#### Scenario: Back with cards on the deck

- **WHEN** the applicant leaves the app with cards on the deck and opens it again
- **THEN** the same cards are shown and no new deck is dealt

### Requirement: The Android empty deck says why its load failed

When a load of matches fails, the Android empty deck SHALL show the reason until a load works, after the snackbar that said it has gone.

#### Scenario: No signal

- **WHEN** the deck can't reach the server and the snackbar goes
- **THEN** the empty deck says "Couldn't load your matches." with the reason, and Check again

### Requirement: The Android deck refills after swipes that were on their way

A refill that read the server while a swipe was still on its way SHALL NOT mark the deck as having seen every match; the deck SHALL refill again when the swipe lands. A refill asked for while another filled the deck SHALL NOT read the server.

#### Scenario: Swiping faster than the server answers

- **WHEN** the applicant swipes every card before the server has taken the swipes, and the server lists only those jobs until it does
- **THEN** the deck shows a spinner, not "You've seen every match for now.", and deals the next matches once the swipes land

### Requirement: The Android deck keeps unsent swipes and Undo when the app is killed

The Android app SHALL keep the swipes still on their way to the server and the swipe Undo would take back on the phone, encrypted with the session, for that server and applicant. At the next sign-in or launch it SHALL send the unsent swipes again, in order, before it deals cards, and SHALL offer that Undo. Sign-out SHALL clear them.

#### Scenario: A swipe the app never sent

- **WHEN** the system kills the app while a right swipe is still on its way, and the applicant opens the app again
- **THEN** the job is queued, its card isn't dealt again, and Undo takes it back

#### Scenario: Undo after the app closes

- **WHEN** the applicant swipes right, closes the app and opens it again
- **THEN** Undo takes the job out of the queue

#### Scenario: Another account

- **WHEN** the phone signs in to another server or applicant
- **THEN** the swipes saved for the earlier one are dropped, never sent

### Requirement: Swipes sent after a relaunch are said
After it sends swipes saved from before the app was killed, the Android app SHALL say how many the server took, as "Sent 2 swipes from before." It SHALL say nothing when it sent none, and SHALL keep a failed swipe's reason instead when that was the last thing to happen.

#### Scenario: Two swipes sent again
- **WHEN** the app was killed with two swipes on their way and is opened again
- **THEN** it sends them and says "Sent 2 swipes from before."

#### Scenario: Nothing to send
- **WHEN** the app is opened again with every swipe already sent
- **THEN** it says nothing

### Requirement: A saved Undo is offered for a day
The Android app SHALL offer an Undo saved from before the app was killed only within a day of the deck's last change. After that it SHALL drop the Undo and still send the unsent swipes.

#### Scenario: Opened two days later
- **WHEN** the applicant swipes, the app is killed and it is opened again two days later
- **THEN** Undo is not offered, and the swipe stays as the server took it

### Requirement: A saved swipe never overrides a later change
Before it sends a swipe saved from before the app was killed, the Android app SHALL read whether the job has an application by now. When it has one, the app SHALL leave that application as it is and send nothing.

#### Scenario: Changed on the website since
- **WHEN** a right swipe never landed before the app was killed, and the applicant marked that job applied on the website before opening the app again
- **THEN** the job stays applied and the app says so

#### Scenario: The swipe had landed
- **WHEN** the server had taken the swipe but the app was killed before it heard
- **THEN** the job keeps its stage and Undo is offered for it

### Requirement: A quick flick swipes the card
A quick flick of at least 32 dp SHALL swipe the top card before the drag passes the threshold, by the website's rule. A quick pull back SHALL keep the card.

#### Scenario: A short, quick flick
- **WHEN** the user flicks a card quickly to the right and lets go
- **THEN** the job joins the queue

### Requirement: The card states experience and visa
The card SHALL show the years of experience, level and visa support the posting states, in the website's words, and SHALL leave out what it does not state.

#### Scenario: A posting that sponsors visas
- **WHEN** a posting asks for 3 years and sponsors visas
- **THEN** the card reads "3+ yrs exp" and "Sponsors Visas"

### Requirement: The Android website tabs survive a crashed page renderer

When the Documents or Profile tab's web page renderer crashes or Android ends it to free memory, the app SHALL stay open, drop that tab's view and open the tab's page again in a new view.

#### Scenario: Android reclaims the renderer

- **WHEN** the renderer of the Documents tab's web view is gone
- **THEN** the app stays open and the Documents tab shows its page again

### Requirement: Being sent to Android sign-in clears the saved session

Whenever the app goes back to sign-in (Sign out, a 401 from `/auth/me`, an account that isn't an applicant's), it SHALL clear the saved session's tokens, so the next launch opens at sign-in.

#### Scenario: A 401 from the account read after a refresh that worked

- **WHEN** the app's refresh succeeds but `/auth/me` still answers 401
- **THEN** the app shows sign-in, and closing and opening it again shows sign-in, not the old account

### Requirement: Swipes finish sending after the Android app closes
A swipe or Undo on its way to the server SHALL go on after Back closes the app, for as long as Android keeps the app's process. One that does not land SHALL stay saved and be sent at the next open. The next open SHALL wait for swipes still on their way before it deals, at most 5 seconds.

#### Scenario: Back right after a swipe
- **WHEN** the applicant queues a job and presses Back at once
- **THEN** the job is queued on the server without opening the app again

#### Scenario: Android ends the process first
- **WHEN** Android ends the app before a swipe lands
- **THEN** the swipe is sent at the next open

### Requirement: Android reads the statistics only for their own tab
A swipe or an Undo SHALL NOT read the applications again while the Auto Apply tab is out of sight. Opening the tab SHALL read them.

#### Scenario: Ten right swipes on Android
- **WHEN** the applicant queues ten jobs and then opens the Auto Apply tab
- **THEN** the app reads the applications once, for the tab

### Requirement: A website tab reloads and changes its address
The Documents and Profile tabs SHALL reload their page when the applicant pulls it down from its top and lets go, and SHALL say when to let go. They SHALL NOT reload when anything under the finger is scrolled down, is a dialog or a field, or drags by itself. When a page does not open, the tab SHALL say why and offer Try again and Change address.

#### Scenario: A pull from the top
- **WHEN** the applicant pulls a page down from its top and lets go
- **THEN** the page loads again at the same address

#### Scenario: Scrolling back up
- **WHEN** the applicant scrolls back up a long page
- **THEN** the page does not reload

#### Scenario: The website is off
- **WHEN** the website does not answer
- **THEN** the tab says why, with Try again and Change address

### Requirement: Releases carry a signed app
Each HireLoop release SHALL attach an Android app that cannot be debugged, signed with HireLoop's own key and carrying the release's version, when the repository holds that key. Without the key the release SHALL still be made, and its run SHALL say that the app is missing.

#### Scenario: A release with the key
- **WHEN** a release is made and the signing key is set
- **THEN** `HireLoop-android.apk` is on the release and installs over the last one

#### Scenario: A release without the key
- **WHEN** no signing key is set
- **THEN** the release is made without the Android app and the run says why

### Requirement: A job taken back after a restart is dealt once
When the Android app opens again with a saved Undo, it SHALL treat that job as already shown, so Undo puts it back on top once and no refill deals it again.

#### Scenario: Swiping while Undo lands
- **WHEN** the user opens the app again, taps Undo and swipes the next card before the Undo finishes
- **THEN** the job taken back is on the deck once

### Requirement: Back stays on the website the tab now shows
When the website's address changes, the Documents and Profile tabs SHALL drop the old site's pages from Back once the new site's first page has loaded.

#### Scenario: Back after a new address
- **WHEN** the applicant changes the website's address and presses Back on the new site's first page
- **THEN** the old site is not shown, and Back goes to Swipe

### Requirement: Dark mode and a font size keep the Android website tabs
When the phone's dark mode or font size changes, the Android app SHALL keep its activity and the website tabs' pages, with what was typed, their history and a file being picked, and SHALL redraw in the new theme and text size. When Android recreates the activity for another change, the app SHALL open each website tab's pages and history again, keeping them only in memory.

#### Scenario: Dark mode while a form is half filled
- **WHEN** the user has typed in a form in the Documents tab and turns the phone's dark mode on
- **THEN** the same page shows with what was typed, the website sees `prefers-color-scheme: dark`, and the app's screens and status bar are dark

#### Scenario: A larger font size
- **WHEN** the user makes the phone's font size larger
- **THEN** the page is not reloaded and its text grows as in a view opened at that size

#### Scenario: The activity is recreated
- **WHEN** Android recreates the activity while the Documents tab shows a page
- **THEN** the tab opens the same page again, with its history

### Requirement: CI builds a release app that cannot be debugged
Every Android CI run SHALL build the release app and SHALL fail when Android could debug it. On `main`, when the repository holds the signing key, the run SHALL sign it with that key and keep it as the run's artifact. A pull request SHALL never receive the key, and without it the run SHALL pass with the release build unsigned and say why.

#### Scenario: A pull request
- **WHEN** a pull request changes `android/`
- **THEN** the release build is made unsigned, checked, and the run says only `main` gets the key

#### Scenario: A push to main with the key
- **WHEN** a change to `android/` reaches `main` and the signing key is set
- **THEN** the run keeps `hireloop-android-release`, a signed app that cannot be debugged

#### Scenario: A push to main without the key
- **WHEN** no signing key is set
- **THEN** the run passes, keeps only the debug APK and says the key is missing

### Requirement: The Android website tabs open a PDF the website shows in a frame
When a frame in a website tab shows a `blob:` file of the website's own origin, such as View Resume's PDF, or the view hands one to its downloads, the Android app SHALL read it from the page, save it to the phone's Downloads and open a PDF in the phone's PDF app. It SHALL take the file only as the answer to its own ask, from the website's origin and main frame, within a minute and once.

#### Scenario: View Resume
- **WHEN** the user taps View on a sent resume in the Documents tab
- **THEN** the PDF is saved to Downloads and opens in the phone's PDF app, or the app says no app on the phone opens PDFs

#### Scenario: A file the app didn't ask for
- **WHEN** a script posts a file with a token the app never gave
- **THEN** nothing is saved
