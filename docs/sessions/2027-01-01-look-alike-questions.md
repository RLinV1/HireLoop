# Look-alike questions no longer get the person's own facts (2027-01-01)

- Found in the 0.20.0 audit, fixed at Raymond's word. Released 0.19.0 has it too.
- One check after the match (`LOOK_ALIKES` in `matcher.js`) instead of a longer `not` on each rule: a box named "country" with the label "Country of birth" used to get past a rule's `not` through its id.
- Most checks apply to labels of 80 characters or less, because a long question can mention an employer or a year in passing.
- "Work phone" still gets the saved phone: many forms mean the number to call. "Alternate phone" and "Secondary email" are left, as the same number twice is no answer.
- The cost: a new harmless wording can be left empty. Add the plain wording to `THEIRS` in `look-alikes.test.js` before changing a pattern.
