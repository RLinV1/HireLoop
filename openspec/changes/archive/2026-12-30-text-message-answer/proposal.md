# Ask once about text messages on applications

## Why

Job forms ask "By providing your phone number, do you agree to receive text message updates about your application?" HireLoop had no saved answer for it, so it agreed for the person or left the question empty, and a person who does not want texts had no way to say so once.

## What Changes

- My Profile > Application Answers asks a Yes or No question about text messages on applications, unset by default.
- The extension answers those questions and boxes from it. A saved No never ticks a box for texts.
- Marketing and job alert texts are never agreed to. With nothing saved, forms are handled as before.

## Impact

`extension/src/content/` (submit, fill, options, profile), the answers schema and My Profile. No migration: the answers are stored as JSON.
