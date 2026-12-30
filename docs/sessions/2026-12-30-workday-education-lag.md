# Workday's Education section filled slowly

- **Asked:** find the lag when the extension fills Education on Workday.
- **Cause:** a search that found nothing shows "No Items", which has no option rows, so the code waited out its 4 seconds. A major is tried under up to four names, so this added up.
- **Done:** `pickInPrompt` in `extension/src/content/workday.js` ends the search once a new "No Items" has stayed for 7 checks (0.6 seconds).
- **Measured on the mock page:** 13.4 to 6.1 seconds when the first two names are not listed, 13.6 to 6.4 when the major is not listed at all. No real change when the first name is listed (2.4 and 2.7).
- **Not checked:** a real Workday application.
