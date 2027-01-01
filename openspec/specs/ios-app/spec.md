# ios-app Specification

## Purpose

The iOS companion app: the HireLoop website in an in-app view, swiping on
auto-apply matches (right queues, left skips) and statistics on the
applicant's applications. It never fills or submits an application. Notes:
`ios/CLAUDE.md`.

## Requirements

### Requirement: A right swipe queues a job for auto apply

The iOS app SHALL deal the applicant's auto-apply matches as cards, best first, and a right swipe (or the check button) SHALL queue the job on the top card for auto apply. The app SHALL NOT fill or submit any application.

#### Scenario: Right swipe on a match

- **WHEN** the applicant swipes right on a job they have no application for
- **THEN** the job is queued for auto apply and the next match is shown

#### Scenario: Server unreachable

- **WHEN** the applicant swipes and the server can't be reached
- **THEN** the card comes back on top with a sentence saying the server couldn't be reached

### Requirement: A left swipe skips a job for good

A left swipe (or the cross button) SHALL save the job as skipped, so the matches never show it again. A job that already has an application past saved SHALL keep its stage.

#### Scenario: Left swipe on a match

- **WHEN** the applicant swipes left on a job they have no application for
- **THEN** its application is skipped and later matches leave it out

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

### Requirement: Undo takes back the last swipe

The app SHALL offer Undo for the last swipe that changed the job's stage, and SHALL send swipes to the server in the order they were made, so Undo always takes back the last one. A swipe that can't reach the server changes nothing, so the swipe before it SHALL stay undoable; Undo SHALL be off while a swipe is still being written.

#### Scenario: Undo a right swipe

- **WHEN** the applicant swipes right and presses Undo before the extension starts the job
- **THEN** the job leaves the queue and its card is on top again

#### Scenario: Undo while offline

- **WHEN** Undo can't reach the server
- **THEN** Undo stays available to try again

#### Scenario: A later swipe fails

- **WHEN** the applicant queues one job, then swipes the next while the server can't be reached
- **THEN** the second card comes back on top and Undo still takes the first job out of the queue

### Requirement: Date Posted narrows the deck

The deck SHALL offer the Jobs page's Date Posted choices (Past 24 Hours, Past 3 Days, Past Week, Past 2 Weeks) inside the server's two-week window, and a new choice SHALL deal a new deck.

#### Scenario: Past 3 Days

- **WHEN** the applicant picks Past 3 Days
- **THEN** only matches posted in the last 3 days are dealt

### Requirement: Statistics come from the applications list

The app SHALL show how many jobs the applicant applied to in total and in the last 7 days, how many are queued, the share that heard back and the share that reached an interview, applications per week for 8 weeks, and the count at each stage, counting days on the phone's own calendar. A saved job SHALL count as In progress, as the web app's Tracker shows it, and there SHALL be no Saved row.

#### Scenario: Rates with no applications

- **WHEN** the applicant has applied to nothing
- **THEN** the rates show no value instead of 0%

#### Scenario: A saved job

- **WHEN** the applicant has one job saved and one started
- **THEN** Statistics shows two In progress and no Saved row

### Requirement: The HireLoop tab shows the website and stays on it

The Documents and Profile tabs SHALL show the HireLoop website named by the API's `web_url` (or the address the user types), opened on its Resumes and Profile pages, SHALL open any link to another site in Safari, SHALL open no new windows, SHALL refuse invalid certificates, and Sign out, on the Profile tab, SHALL clear the website's cookies and storage.

#### Scenario: A link to another site

- **WHEN** a page in the Documents tab links to another site
- **THEN** the link opens in Safari and the tab stays on its page

### Requirement: The app talks only to the server its user typed

The app SHALL accept an `https://` address anywhere and an `http://` address only on a private network, SHALL check that the address answers as a HireLoop API before sending a password, SHALL follow no redirect, and SHALL keep its session in the Keychain on this device only.

#### Scenario: Plain http to a public address

- **WHEN** the user enters `http://` with a server outside their home network
- **THEN** the app refuses it before sending anything

#### Scenario: A server that can't be reached at launch

- **WHEN** the app starts signed in and the server can't be reached
- **THEN** it shows a Try again screen and keeps the session, instead of asking for the password again

### Requirement: iOS reads the statistics only for their own tab
A swipe or an Undo SHALL NOT read the applications again while the Auto Apply tab is out of sight. Opening the tab SHALL read them.

#### Scenario: Ten right swipes on iOS
- **WHEN** the applicant queues ten jobs and then opens the Auto Apply tab
- **THEN** the app reads the applications once, for the tab

### Requirement: Filters narrow the deck

The Swipe tab SHALL offer the Jobs page's filters. A filter that takes its choices from the server SHALL list what the user's server lists, and a chosen value SHALL stay on screen to turn off even when the server no longer lists it. Salary SHALL offer a minimum and a maximum. Within a group any choice SHALL match and groups SHALL combine. A new choice SHALL deal a new deck, and the choices SHALL be kept between launches.

#### Scenario: Remote only

- **WHEN** the applicant picks Remote under Workplace
- **THEN** only remote matches are dealt, and the Filters chip shows one choice on

#### Scenario: A place from the server's list

- **WHEN** the applicant picks a place the server lists under Location
- **THEN** only matches in that place are dealt

#### Scenario: Salary follows the job types

- **WHEN** the applicant picks only Full-Time, which is paid by the year
- **THEN** Salary offers the yearly presets only, and an hourly minimum that was on is dropped

#### Scenario: A typed role

- **WHEN** the applicant types "C++ Developer" under Other Roles
- **THEN** the deck is dealt again with only matches for that role

### Requirement: The iOS deck's filters come from the server's shared list

The app SHALL draw the filters the server's shared list has, in its order, and skip a kind it can't draw. The app SHALL use the last list it read, else the one it came with, when the server can't send it.

#### Scenario: A choice the website gained

- **WHEN** the server's list has a choice the app was built without
- **THEN** Filters offers it with no new version of the app

#### Scenario: A server with no list

- **WHEN** the server is older than the shared list
- **THEN** Filters offers the list the app came with

### Requirement: The app follows the phone's light or dark setting

The iOS app SHALL draw in the web app's light palette when the phone is light and in its dark palette when the phone is dark, and the website tabs SHALL see the same setting.

#### Scenario: Phone set to dark

- **WHEN** the phone is set to dark and the applicant opens the Swipe tab
- **THEN** the cards, chips and panels are drawn in the dark palette

### Requirement: The iOS deck's cards show the company's logo from the user's server

A card in the iOS app SHALL show the company's logo when the user's HireLoop server keeps a bitmap icon for the company's website, and the company's first letter otherwise. The app SHALL fetch logos only from the user's own server, without the session's token, SHALL ask only once per session for a logo it got or that does not exist, and SHALL ask again after a minute for one whose load failed.

#### Scenario: A company the server has an icon for

- **WHEN** the top card's company has a website whose icon the server keeps
- **THEN** the card shows that icon, named "<company> logo" for VoiceOver, in place of the company's letter

#### Scenario: A company with no icon

- **WHEN** the company has no website, the server has no icon for it, or the icon is an SVG
- **THEN** the card shows the company's first letter

#### Scenario: A logo request carries no token

- **WHEN** the app asks the server for a company's logo
- **THEN** the request has no Authorization header

#### Scenario: A short drop in the connection on iOS

- **WHEN** a logo's request fails because the connection dropped, and a card for that company shows more than a minute later
- **THEN** the app asks for the logo again

### Requirement: An iOS card names the posting's site

A card in the iOS app SHALL name where the posting came from and the site its application link opens, in the website's words, and nothing when the server names no site it knows.

#### Scenario: A Greenhouse posting

- **WHEN** a match on Greenhouse came from the company's own job board
- **THEN** its card says "Company Job Board · Greenhouse" beside when it was posted

#### Scenario: A posting from a public list

- **WHEN** a match on Greenhouse came from Simplify's list
- **THEN** its card says "Simplify · Greenhouse"

### Requirement: Swipe is the iOS app's main screen of four tabs

The signed-in iOS app SHALL open on Swipe and SHALL have four tabs, in this order: Swipe, Auto Apply, Documents and Profile, the same as the Android app.

#### Scenario: Signing in on iOS

- **WHEN** the applicant signs in
- **THEN** the swipe deck shows, and the tab bar reads Swipe, Auto Apply, Documents, Profile

### Requirement: The iOS Auto Apply tab holds its settings and the statistics
The Auto Apply tab SHALL show the switches of the website's Settings > Auto Apply (Auto Apply and Submit for Me), with the website's words and as the server keeps them, and show the statistics under them. A change SHALL save at once and SHALL send only the switch that changed, so the server keeps every other setting. Turning Auto Apply on SHALL first show how it works and what the person allows, and SHALL save nothing until they agree.

#### Scenario: Turning Submit for me off on iOS

- **WHEN** the applicant turns off Submit for Me on the Auto Apply tab
- **THEN** the server keeps it off, and every other setting stays as it was, one changed on the website a moment ago included

#### Scenario: A server older than the settings

- **WHEN** the signed-in server has no Auto Apply settings to read
- **THEN** the swipe deck shows, and the tab bar reads Swipe, Auto Apply, Documents, Profile

### Requirement: The iOS empty deck says why the matches didn't load

When loading the matches fails, the empty deck SHALL say so with the reason (the server couldn't be reached, or the applicant has no experience to score against) until a load works, after the toast has gone.

#### Scenario: No experience yet

- **WHEN** the server has no profile for the applicant
- **THEN** the empty deck says "Couldn't load your matches." with the sentence to add experience in HireLoop first

### Requirement: The iOS app looks for new matches when it comes back to the front

When the app comes back from the background with an empty deck and no load running, it SHALL load the matches again; on the Auto Apply tab it SHALL read the statistics and the switches again. Cards still on the deck SHALL stay.

#### Scenario: A posting came in while the app was away

- **WHEN** the applicant has seen every match, a new posting comes in, and the app comes back to the front
- **THEN** the new posting is on top of the deck

### Requirement: The iOS app shows only the newest answer for the account

The statistics and the Auto Apply switches SHALL show only the answer to the newest read. An answer that arrives after a newer read, after a save, or after sign-out SHALL be dropped, so one account's numbers never show for the next.

#### Scenario: Signed out while statistics load

- **WHEN** the applicant signs out before the statistics read ends
- **THEN** the late answer is dropped and the next sign-in starts with no statistics shown

### Requirement: The iOS deck reads well with VoiceOver and large text

VoiceOver SHALL read each "Why It Fits" line as "Matches: <text>" or "Missing: <text>" and SHALL say the toast's sentence. At the largest text sizes the card's title and facts SHALL stay inside the card (they scroll with the highlights) and the swipe buttons SHALL stay usable.

#### Scenario: Largest text size

- **WHEN** the phone uses the largest accessibility text size
- **THEN** the top card's title is on screen inside the card and the queue button works

### Requirement: An iOS Auto Apply switch saves one at a time

The iOS Auto Apply tab SHALL save one switch at a time, as the Android app does, and a read of the settings that started before or during a save, or that a newer read overtook, SHALL NOT change the switches. A save or read still on its way at sign-out SHALL change nothing shown.

#### Scenario: A double tap on iOS

- **WHEN** the applicant taps a switch twice before the first save ends, even before the switches redraw as disabled
- **THEN** one save is sent and the switch shows what the server kept

#### Scenario: A slow read and a quick tap on iOS

- **WHEN** the tab opens on a slow server and the applicant turns Submit for me off before the read comes back
- **THEN** Submit for me stays off

#### Scenario: Signed out while a switch saves on iOS

- **WHEN** the applicant signs out before a switch's save ends
- **THEN** the late answer is dropped and the next sign-in's tab starts with nothing shown

### Requirement: The iOS deck is done only when no swipe is on its way

A load of the matches that read the server while a swipe was still being written SHALL NOT mark the deck as having no more matches; the swipe's landing SHALL load again. A refill asked for once the deck is full again SHALL read nothing. The empty deck SHALL show the spinner while swipes are on their way.

#### Scenario: Swipes faster than the server

- **WHEN** the applicant swipes the last three cards while the server is slow and presses Check again
- **THEN** the deck is not marked as having seen every match, and once the swipes land it holds the next matches

#### Scenario: The last match

- **WHEN** the applicant's last swipes land and the server has no other match
- **THEN** the deck says the applicant has seen every match

### Requirement: The iOS app keeps unsent swipes and Undo when it is killed

The app SHALL save, at each change, the swipes not yet written and the last swipe Undo can take back, with the account and server they belong to. The next sign-in to that account SHALL send the unsent swipes in swipe order before it deals and SHALL offer that Undo. Another account SHALL NOT get them, and sign-out SHALL drop them.

#### Scenario: Killed while a swipe is on its way

- **WHEN** the applicant swipes right, iOS kills the app before the server answers, and the applicant opens the app again
- **THEN** the job is queued and is not dealt again

#### Scenario: Undo after a relaunch

- **WHEN** the applicant swipes right, the app is killed, and the applicant opens it again
- **THEN** Undo is offered and takes the job out of the queue

#### Scenario: Still offline at the relaunch

- **WHEN** an unsent swipe can't reach the server at the next launch
- **THEN** its card is back on top with the reason, to swipe again

### Requirement: Swipes sent after a relaunch are said
After it sends swipes saved from before the app was killed, the iOS app SHALL say how many the server took, as "Sent 2 swipes from before." It SHALL say nothing when it sent none, and SHALL keep a failed swipe's reason instead when that was the last thing to happen.

#### Scenario: Two swipes sent again
- **WHEN** the app was killed with two swipes on their way and is opened again
- **THEN** it sends them and says "Sent 2 swipes from before."

#### Scenario: Nothing to send
- **WHEN** the app is opened again with every swipe already sent
- **THEN** it says nothing

### Requirement: A saved Undo is offered for a day
The iOS app SHALL offer an Undo saved from before the app was killed only within a day of the deck's last change. After that it SHALL drop the Undo and still send the unsent swipes.

#### Scenario: Opened two days later
- **WHEN** the applicant swipes, the app is killed and it is opened again two days later
- **THEN** Undo is not offered, and the swipe stays as the server took it

### Requirement: A saved swipe never overrides a later change
Before it sends a swipe saved from before the app was killed, the iOS app SHALL read whether the job has an application by now. When it has one, the app SHALL leave that application as it is and send nothing.

#### Scenario: Changed on the website since
- **WHEN** a right swipe never landed before the app was killed, and the applicant marked that job applied on the website before opening the app again
- **THEN** the job stays applied and the app says so

#### Scenario: The swipe had landed
- **WHEN** the server had taken the swipe but the app was killed before it heard
- **THEN** the job keeps its stage and Undo is offered for it

### Requirement: A quick flick swipes the card
A quick flick of at least 32 points SHALL swipe the top card before the drag passes the threshold, by the website's rule. A quick pull back SHALL keep the card.

#### Scenario: A short, quick flick
- **WHEN** the user flicks a card quickly to the right and lets go
- **THEN** the job joins the queue

### Requirement: The card states experience and visa
The card SHALL show the years of experience, level and visa support the posting states, in the website's words, and SHALL leave out what it does not state.

#### Scenario: A posting that sponsors visas
- **WHEN** a posting asks for 3 years and sponsors visas
- **THEN** the card reads "3+ yrs exp" and "Sponsors Visas"

### Requirement: A swipe that changed nothing keeps the earlier Undo

A swipe the server answers with the job's existing stage ("already in your queue", "you already applied") changes nothing, so the iOS app SHALL keep offering Undo for the swipe before it, as the Android app does.

#### Scenario: The next job was already queued

- **WHEN** the applicant skips one job, then swipes right on a job that is already in the queue
- **THEN** the app says the job is already in the queue and Undo still takes back the skip

### Requirement: An iOS website tab that reaches the login page gets the app's session

When a website tab's address becomes the website's `/login` page, whether by a full page load or by the website's own in-page navigation, the iOS app SHALL hand it the app's session (at most once a minute), as the Android app does.

#### Scenario: The website's router moves to the login page

- **WHEN** the website sends a signed-out tab to `/login` without loading a new page
- **THEN** the app hands the tab its session instead of leaving the website's own login page shown

### Requirement: The iOS app keeps saved swipes out of backups

The iOS app SHALL keep the unsent swipes and saved Undo, with the account and server they belong to, in the Keychain for this device only, never in the settings that go into backups. A value an older version left in the settings SHALL be moved once, and the first launch after an install SHALL drop any left from an earlier install.

#### Scenario: Updating from an older version

- **WHEN** an older version left unsent swipes in the settings and the applicant updates the app
- **THEN** the swipes are moved to the Keychain and removed from the settings, and the next sign-in to that account still sends them

### Requirement: The iOS Auto Apply settings read with missing keys
The iOS app SHALL read the Auto Apply settings even when the server leaves a key out, taking the same defaults as the Android app and the website: Auto Apply off, Submit for Me on.

#### Scenario: An older server

- **WHEN** the server's answer has no `enabled` key
- **THEN** the Auto Apply tab shows the switches with those defaults instead of failing

### Requirement: The iOS deck respects Reduce Motion
With the phone's Reduce Motion on, a card that is queued or skipped SHALL leave the deck with no throw and no rotation of its own.

#### Scenario: A button press with Reduce Motion on
- **WHEN** Reduce Motion is on and the applicant presses Queue
- **THEN** the next card shows at once and the job is queued

### Requirement: The iOS app's Sign out ends the website tabs' session at the website

Sign out SHALL send the cookies the website tabs held to the website's `POST /api/sign-out`, giving up after 5 seconds, and SHALL finish even when the website can't be reached.

#### Scenario: The website's session ends at the server

- **WHEN** the applicant signed in to the website in a tab and signs out of the app
- **THEN** the website is asked to end that session, and a copy of its cookies no longer signs in

#### Scenario: The website is off

- **WHEN** the applicant signs out while the website does not answer
- **THEN** Sign out finishes at once and the app shows the sign-in screen
