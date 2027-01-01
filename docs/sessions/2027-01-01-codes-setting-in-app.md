# The Gmail codes setting lives in HireLoop only (2027-01-01)

- Raymond: it should not be a checkbox in the extension, and the envelope should say to enable it in HireLoop. So the checkbox, `setGmailCodes` and its PATCH are gone from the extension.
- With the setting off, the envelope says where to turn it on, with an Open HireLoop button (`#turn-on-codes`). It is checked before the page is, so it shows on any tab.
- `/settings/notifications?turn_on=codes` stays: older installed extensions still open it.
