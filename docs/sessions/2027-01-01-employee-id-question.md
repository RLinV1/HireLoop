# Cisco's "issued an Employee ID" question (2027-01-01)

- Raymond saved No for "Have you worked here before?", and Cisco's form still said there was no saved answer.
- Cisco asks whether you were ever issued a Cisco Employee ID or email address. `asksWorkedHere` in `fill.js` knew only "worked for", "employed by" and "employee of". It now knows the employee ID wording too (`HAD_STAFF_ID`).
- Asked as a list, the question matched the email rule because of "email address". `matcher.js` no longer reads "been issued" questions as email.
- A company in the applicant's experience and "government employee ID" are still left to the person.
- Left: not tried on Cisco's live form.
