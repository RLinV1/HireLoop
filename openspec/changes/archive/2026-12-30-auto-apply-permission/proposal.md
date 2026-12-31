# Ask once before Auto Apply runs, then let it do every step

## Why

Settings had three switches that overlapped: Submit for Me, Submit Without Review and Create Accounts for Me. Raymond asked why the first two were separate, and said Auto Apply should mean everything is automated: create the account, sign in, go through the steps and submit. He also said people must give permission, be told how it works, and see a notification in the app when it fails.

## What Changes

- **BREAKING:** Auto Apply is off for everyone, current users included, until they agree. The first use explains how it works and lists what they allow.
- Settings > Auto Apply has two switches: Auto Apply, and Submit for Me (on by default).
- Submit Without Review and Create Accounts for Me go away. With permission, Auto Apply creates accounts, signs in, goes through each step and sends answers HireLoop AI wrote. With Submit for Me off, it does all but the last press.
- The permission step says that jobs that email a code need Fill Verification Codes From Gmail, a separate choice, and links to it.
- The bell shows one notification when a job Auto Apply had needs the person.
- The extension's own Create Accounts and Sign In for Me stays, for pages the person fills by hand.

## Impact

- One migration: `auto_apply_settings.agreed_at`. No row is filled in.
- The server gives an extension no job and no permission to submit without it, so installed extensions follow at once.
- CAPTCHAs, passwords the site does not have saved, and questions with no known answer still wait for the person.
- Website, extension, Android, iPhone, privacy policy, terms.
