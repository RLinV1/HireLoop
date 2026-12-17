# 2026-12-16: leave look-alike questions to the applicant

Branch `fix/wrong-work-answers`.

## What changed

Run on real postings, the matcher answered questions that only share words
with a saved answer. The fix is mostly in `extension/src/content/matcher.js`,
`options.js` and `profile.js`.

- **Other countries.** A work authorization, right to work or sponsorship
  question that names another country (`ELSEWHERE`, `PLACES_ELSEWHERE`) is
  not matched to the saved answers, which are about the United States.
- **A job elsewhere.** `main.js` asks `abroad(pageText, labels)`. If the
  page names another country or city and shows no sign of the United States,
  `fill.js` leaves
  `work_authorized_us`, `needs_sponsorship`, `us_work_unsponsored` and
  `work_authorization_status` for the applicant, with the reason "Your saved
  answer is about the United States; this job looks to be elsewhere". A
  question that names the United States is still answered.
- **Sponsorship wording.** A new fact `us_work_unsponsored` is yes only when
  the applicant is authorized and needs no sponsorship, no otherwise. One
  box that asks "authorized to work? ... sponsor?" is left alone. Statements
  such as "I will not need sponsorship" are not the question.
- **Look-alikes.** GPA for a graduate or doctorate, high school, graduate
  school, a "city" in a school box, a preferred or desired location, and
  yes/no questions that landed in a text box are left blank. A box that
  says "search" is never touched. Citizenship, U.S. person and "citizen or
  permanent resident" come from the saved status.
- **Degrees.** `degree_completed` (the latest entry with an end month) is
  "highest degree earned". `degree` stays the one under way. `is_student`
  is yes while an entry is under way.
- **More wordings.** Start dates in month, day and year boxes (named by the
  question above, `asks`), hourly rate, a full address in one box,
  pronouns as words, the United States under its names, degree initials
  (BS, MA), graduation as "Spring 2027", options that differ only by
  spaces, and "not Hispanic or Latino" wordings.
- **Questions turned round.** "Are you a non-US citizen?" or "unable to
  work" would get the opposite of the truth, so `fitsFact` leaves them
  blank. It reads only the sentence that asks, so a note beside the question
  changes nothing. Permit details, countries missing from the list and "I
  acknowledge" options are left blank too. A code review found these.
- **Preferred name.** A required preferred name gets the first name (the
  full name when the label says full), as a "review" result. An optional one
  stays blank.

## Decisions

- An empty box the applicant fills is better than a wrong answer in it.
- The meaning of a question is read from its words, not from one keyword
  such as "sponsor" or "work".

## Left

- The wordings and pages came from real postings. Other countries and
  wordings will turn up; add them to the lists and to
  `extension/test/live-questions.test.js`.
- The month, day and year rule reads `asks`, which the scan sets in
  `fix/read-drawn-lists-and-groups`. Without that change a date in three
  boxes stays unread.

## Pick up

`npm test` and `npm run lint` in `extension/`. The new tests are in
`extension/test/live-questions.test.js`; two lines of
`extension/test/matcher.test.js` use the new fact names.
