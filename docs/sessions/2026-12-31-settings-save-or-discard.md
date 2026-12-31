# Settings saves or discards

Raymond: "if i change settings in settings it should ask to confirm with a modal otherwise i can discard."

## What changed

- `useStagedSetting` (`settings/unsaved-changes.tsx`) holds a changed switch until Save. New Matches, Follow-Up Suggestions, the three emails, Fill Verification Codes From Gmail, Submit for Me and Swipe use it.
- `SaveBar` at the modal's foot has Save Changes and Discard. `SaveQuestion` asks on close, in a card over the modal. This is the one exception to "never a dialog over a dialog". Application Info and My Profile keep their bar.
- Personal Details and Job Preferences can be saved from the question too.
- `/settings/notifications?turn_on=codes` opens Google at once, for the extension's button.

- The question looks like the app's other dialogs: 24px of room, two buttons, and an X (or Escape) to keep editing. Raymond found the first one too compact, with a poor Keep Editing link.
- The Gmail card reads its state every 5 seconds while the page is visible, so a switch changed in the extension shows.
- The desktop app asks "Leave without saving?" on a reload with unsaved changes (`will-prevent-unload`). Without it Electron cancels the reload and says nothing.

## Left as it was

Auto Apply's permission asks its own question. Turning it off, Google sign-in, Disconnect, stopping Gmail stage suggestions and AI Models' buttons act at once.

## Checked

The real modal and switches in a test page with fake saves: nothing is sent on a flip, Discard, Save, a refused save, Keep Editing and Google with unsaved changes. Not tried on a running stack, and the desktop question was not tried in the built app.
