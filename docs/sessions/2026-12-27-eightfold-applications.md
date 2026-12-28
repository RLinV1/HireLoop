# Eightfold applications (Lockheed Martin) go through

- Auto Apply stuck on the posting: its hidden "how well do you match" upload looked like the application form, so Apply Now was never followed. Such an upload no longer counts, and gets no resume.
- The fill presses I Agree on an open privacy or terms notice (`noticeButton` in `extension/src/content/submit.js`), shows it and keeps its words with the application.
- The source question falls back in a fixed order, and its Details list is filled. 16 or older is always Yes. The visa status list follows the saved work authorization.
- Eightfold draws its upload box again after each file, which got the resume three times. It now gets it once.

**Decided:** Raymond asked for the I Agree press, the source order, Details and the age answer (2026-12-27). HireLoop never claims a referral. Someone on an F-1, H-1B or other visa gets "None of the above" on a list that names no visa, because "temporary resident" is a separate legal status. Asylee and refugee share one saved answer, so a list that splits them is left for the person.

**Checked:** the live form was filled with made-up data while everything the page tried to send was blocked. Nothing was submitted. `live-forms.mjs` lets Eightfold's read-only questions call through, since the form is not drawn without it.

**Left:** Lockheed's export-control questions, government employment, clearance questionnaire and accommodation request stay with the person.
