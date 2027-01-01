# Agreement boxes no longer state facts for the person (2027-01-01)

- Found in the 0.20.0 audit and fixed at Raymond's word. Released 0.19.0 has it too.
- The old rule was a list of words for facts. Any fact it did not name was ticked. `statesFact` turns it around: "I" or "you" followed by a verb it does not know as harmless ("read", "agree", "understand") makes the box the person's. An unknown verb is left, never ticked.
- `CONDITIONS` holds the job's own conditions, which have no "I" to find.
- Kept as agreements on purpose: an interview recording policy, and sharing data inside a company group to process the application.
- The cost: a new harmless wording can stop a form at Needs you. Add its verb to `STATES_I` with a test in `terms-boxes.test.js`.
- A question such as "Do you acknowledge that you are entitled to work in the US?" is still answered from the saved work authorization, not as an agreement.
