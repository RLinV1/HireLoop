# Worked here before and terms boxes, in any wording (2027-01-01)

- Raymond's saved No was not used on AAA's Workday form: the rule knew "employed by", "for" and "at", not "with".
- Workday names that field `candidateIsPreviousWorker` whatever the company writes, so `matcher.js` reads the name first (`via: "previous-worker"`). `asksWorkedHere` in `fill.js` stays as the fallback for other fields, and knows more wordings.
- Workday's terms boxes have names too (`NAMED_TERMS` in `submit.js`). The name never overrides the words: a box that swears to a fact is still left.
- Both rules were tried on 1,574 questions from 231 companies' public Greenhouse postings (read only). 53 "worked here" questions get the saved answer, up from the older rule's narrower set, and none of them asks about anything else.
- Found there and fixed: two arbitration agreements were ticked, because only the option ("Accept") was read and not the question above it. They are now left, as are rules about using AI, drug tests and "all information above is correct".
- Only Workday uses the saved answer (`main.js`), as before: it is saved under By Site > Workday.
- Left: not tried on AAA's live form. A question worded in a way nobody has sent us yet is still left under Needs you.
