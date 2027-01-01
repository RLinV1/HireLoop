# admin-accounts Specification

## Purpose

Who runs a HireLoop: the main admins set in its settings, the admins they make, and what each may do to users and the waitlist on the Admin page.

## Requirements

### Requirement: Owners and admins
The accounts on `HIRELOOP_ADMINS` SHALL be owners. An owner SHALL be able to make any other user an admin and to revoke an admin, with effect on that user's next request. An admin who is not an owner SHALL NOT make or revoke admins. No one SHALL revoke or delete an owner through the admin page. App health and the error reports SHALL be the owners' alone.

#### Scenario: An owner makes an admin
- **WHEN** an owner presses Make Admin on a user
- **THEN** that user sees Admin in the profile menu on their next page

#### Scenario: A promoted admin tries to make an admin
- **WHEN** an admin who is not an owner asks the API to make or revoke an admin
- **THEN** the API refuses and nothing changes

#### Scenario: A promoted admin asks for the error reports
- **WHEN** an admin who is not an owner asks the API for app health or a report
- **THEN** the API refuses and the Admin page shows no App Health tab

#### Scenario: Someone who is not an admin
- **WHEN** any other user opens the admin page
- **THEN** they get the not found page and the profile menu has no Admin row

### Requirement: Admins see the users
The admin page SHALL list every user with name, email, join date, last sign-in, role and counts of resumes and jobs, with a search by name or email. It SHALL NOT show resumes, answers or which jobs a user applied to.

#### Scenario: Finding a user
- **WHEN** an admin searches for part of an email
- **THEN** only the users whose name or email holds it are listed

### Requirement: Admins delete accounts
An admin SHALL be able to delete a regular user's account and files for good, after a dialog that asks to confirm. Only an owner SHALL be able to delete an admin's account. An admin's own account SHALL be deleted only from Settings.

#### Scenario: Deleting a user
- **WHEN** an admin presses Delete Account and confirms
- **THEN** the account, its files and its data are gone

#### Scenario: A promoted admin tries to delete an admin
- **WHEN** an admin who is not an owner asks to delete an admin's account
- **THEN** the API refuses and the account stays

### Requirement: Admins decide waitlist requests
An admin SHALL be able to approve or decline each waitlist request, and to approve one declined before. An approval SHALL take effect at once and email a sign-up link through the stack's mail server. When the email cannot be sent, the approval SHALL stay and the page SHALL say so and offer to send it again.

#### Scenario: Approving
- **WHEN** an admin approves a request
- **THEN** that email can sign up at once and gets an email with the sign-up link

#### Scenario: The email fails
- **WHEN** the mail server refuses the message
- **THEN** the person is still approved and the page offers Send Again

### Requirement: Admins see stats by day
The Admin page SHALL have a Stats tab with users online (last 5 minutes) and jobs in progress, and for each of the last 7 or 30 UTC days the active users, new users, applications filled and sent, form pages with a failed field, and fields left to the user. It SHALL show the last 30 days by hiring system too. It SHALL NOT show who did what.

#### Scenario: An admin opens Stats
- **WHEN** an admin opens the Stats tab and picks 7 Days
- **THEN** each chart shows seven days, a day with nothing as zero

#### Scenario: A person who comes back the same day
- **WHEN** one person uses HireLoop many times in a day
- **THEN** that day's active users count them once

#### Scenario: A Workday walk
- **WHEN** one Workday application is filled over several steps
- **THEN** Applications Filled counts it once

#### Scenario: Someone who is not an admin
- **WHEN** any other user asks the API for the stats
- **THEN** the API refuses

### Requirement: Long messages fold on the Admin page
The Waitlist and Feedback tabs SHALL show each message on one line. A message that does not fit SHALL offer Show Full Message, which opens all of it in place, and Show Less, which folds it again.

#### Scenario: A long message
- **WHEN** an admin presses Show Full Message
- **THEN** the whole message shows with its line breaks, and the button says Show Less

#### Scenario: A short message
- **WHEN** a message fits on its line
- **THEN** it has no button

### Requirement: Admin actions are recorded
HireLoop SHALL keep one record each time an admin makes or revokes an admin, deletes an account, or approves or declines a waitlist request: the admin's email, the action, the account's email and the time. An action that changes nothing SHALL leave no record. Only a main admin SHALL read them, on the Admin page's Activity tab, newest first. A record SHALL outlive both accounts and SHALL be removed once it is over a year old and another is written.

#### Scenario: An admin deletes an account
- **WHEN** an admin deletes a user
- **THEN** the main admin sees who deleted which account, and when

#### Scenario: An admin who is not a main admin
- **WHEN** a promoted admin asks for the record
- **THEN** the API refuses and the Admin page shows no Activity tab

### Requirement: Old records are deleted on time
The stack SHALL delete, after each round of its `jobs` service, records older than the period set for their kind, and SHALL log only how many. Unread notifications SHALL stay. A failed clean-up SHALL NOT stop the round. The privacy page SHALL name the periods.

#### Scenario: A record past its period
- **WHEN** a round ends and a read notification is more than 90 days old
- **THEN** it is deleted

#### Scenario: The clean-up fails
- **WHEN** the database refuses the clean-up
- **THEN** the round's jobs are kept and the next round tries again

### Requirement: Admin pages show they are loading
The Admin page and the App Health pages SHALL draw a skeleton while their content is read. The Admin page's tabs SHALL stay in place while a tab loads, and a failed read of the tab counts SHALL leave the counts out and nothing else.

#### Scenario: Opening a tab
- **WHEN** an admin presses a tab whose content is still being read
- **THEN** the tabs stay, a skeleton takes the place of the last tab's content, and the new content replaces it

#### Scenario: Opening an App Health page
- **WHEN** the main admin presses Scrape Health and its numbers take several seconds
- **THEN** the admin shell shows a skeleton until the numbers arrive

#### Scenario: The counts cannot be read
- **WHEN** the read of the tab counts fails
- **THEN** the tabs show without counts and the open tab still loads
