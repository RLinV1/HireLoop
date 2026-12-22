## 1. Core

- [x] 1.1 `Unreachable` for a server that can't be reached, with one plain sentence
- [x] 1.2 Unreadable answers become `ApiException`, with unit tests
- [x] 1.3 `onSignedOut` when the server refuses the refresh token, with unit tests
- [x] 1.4 Undo stays when the server can't be reached, with unit tests

## 2. App

- [x] 2.1 "Can't reach HireLoop" screen at launch with Try again and Sign out
- [x] 2.2 A refused refresh token goes back to sign-in with the reason
- [x] 2.3 The sign-in password stays out of the saved state

## 3. Tests and docs

- [x] 3.1 Emulator tests: unreachable at launch (Try again, Sign out), session ended by the server
- [x] 3.2 `android/CLAUDE.md`, `android/README.md`, session note
