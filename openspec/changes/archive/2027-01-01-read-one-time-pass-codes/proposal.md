## Why

An Oracle application emailed "You must confirm your identity using the one-time pass code: ...", and the envelope said "No verification code in the last 15 minutes." HireLoop knew "passcode" and "one-time code", never "pass code" in two words.

## What Changes

- The server reads a code named a "pass code" or "pass-code" like a passcode.
- The extension knows a box with that label as a code box.

## Impact

`gmail_codes.py` and `submit.js`. No migration and no new setting. Whose mail may hold a code is unchanged: a company that writes from its own address is still read only for the envelope, and only while that company is on the tracker.
