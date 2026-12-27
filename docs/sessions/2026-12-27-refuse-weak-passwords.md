# Refuse easy passwords

- Raymond asked that people use secure passwords, not common ones. Design and rule: `docs/auth.md`, "Easy passwords are refused".
- One check, in the API, so the three places that set a password cannot drift apart. No forced symbols: "Password1!" has them all and is among the first guesses.
- Existing passwords are untouched, so an account with an easy one keeps it until its owner changes it.
- Not tried in a browser; the forms use the error line they already had.
- Left: a live strength meter while typing, and asking people with old easy passwords to change them.
