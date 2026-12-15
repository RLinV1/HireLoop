# 2026-12-15: Ashby and Lever forms

**What changed.** The extension reads Ashby's required questions (a generated
CSS class on the label), reads a Yes/No button pair with a hidden checkbox as
one question, and no longer takes "Palantir Technologies" for a job title on
Lever. Code: `extension/src/content/scan.js` and `job.js`.

**Learned.** A `required` class says something only about the label it sits on.
The first version also looked at the form and at neighbouring labels, and
marked optional questions required on forms that put every label and box side by
side. `test/ashby.test.js` covers both.

**Checked.** Unit tests, plus a live Ashby form (Ramp) and a live Lever form
(Palantir) with a made-up applicant. Nothing was submitted. Greenhouse answered
the test browser with a 403, so it was left alone.

**Left.** Nothing for this change.
