## MODIFIED Requirements

### Requirement: The desktop app opens on the last page
The desktop app SHALL remember the path of the last page of the applicant's own on the website and open it at the next start. It SHALL never remember a sign-in, session, saved password or admin page, nor anything after `?` or `#` in an address, and SHALL forget the page on sign-out and Change Server. For a website served under a path, such as `https://host/hireloop`, the page SHALL be read under that path, a whole segment at a time, and a remembered page SHALL open only on the website's own origin and under its path.

#### Scenario: Still signed in
- **WHEN** a person quits the app on their Applications page and starts it again while signed in
- **THEN** the app opens on Applications

#### Scenario: Signed out
- **WHEN** the person signs out
- **THEN** the page is forgotten and the next start opens as before

#### Scenario: The page is gone
- **WHEN** the website answers the remembered page with an error
- **THEN** the app opens Home

#### Scenario: A website served under a path
- **WHEN** a person quits the app on `https://host/hireloop/applications` and starts it again while signed in
- **THEN** the app opens `https://host/hireloop/applications`

#### Scenario: A page that would leave the path
- **WHEN** the remembered page has a segment that reads as `..`, such as `%2e%2e`
- **THEN** it is not opened, and the app opens as before

### Requirement: The desktop app says when jobs need the applicant

While signed in, the desktop app SHALL look at the queue's counts in the background, through the website's own sign-in, and show, from its menu bar or tray icon, how many jobs are queued and how many need the applicant. When the number that need the applicant goes up, it SHALL send a notification, unless the applicant turned notifications off. It SHALL NOT notify for jobs that already needed the applicant at its first look after sign-in.

#### Scenario: A job starts to need the applicant

- **WHEN** a queued job's application moves to needs you and the app looks again
- **THEN** a notification says an application needs the applicant, and clicking it opens Auto Apply in the browser

#### Scenario: Nothing new

- **WHEN** the same jobs need the applicant as at the last look
- **THEN** no notification is sent

#### Scenario: Signed out

- **WHEN** the applicant signs out on the website
- **THEN** the tray says signed out and clears the count

#### Scenario: Signed out on a website served under a path

- **WHEN** the applicant signs out on a website served under a path, such as `https://host/hireloop`
- **THEN** the tray says signed out at once, as at the root of a host
