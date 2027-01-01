# Codes called a "pass code" are found (2027-01-01)

- Raymond pressed the envelope on a BNY (Oracle) application minutes after the code came, and it found none. The email said "one-time pass code"; `_PHRASE` and `_TIED_AFTER` in `gmail_codes.py` knew only "passcode". `PHRASE` in the extension's `submit.js` had the same gap.
- Oracle's codes come from the company's own address (`people.bny.com`), not from `oraclecloud.com`. So the envelope reads one only while that company is on the tracker, and nothing fills it by itself. Not widened here: the sender check is what keeps another site's code off the page.
