## Why

On Windows and Linux, closing the window quit the app, so the tray count and notifications stopped, though the README says Open at Login keeps them coming. And after "Couldn't open your HireLoop website" the window stayed on the address form even once the tray's check reached the server again.

## What Changes

- Closing the window keeps the app in the tray on Windows and Linux, as on a Mac. Starting the app again opens the window.
- Open at Login starts with the window closed on Mac and Linux too.
- The website opens again by itself when the server answers after a failed check, and the form has a Try Again button.

## Impact

The desktop app only. With no server saved there is no tray icon, so closing the window still quits on Windows and Linux.
