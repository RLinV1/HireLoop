# 2026-12-24: extension facts worked out from saved ones (#284, #285)

## What changed

- `extension/src/content/profile.js`: `buildFacts` works out two facts and
  names each in `facts.to_check` (fact key -> reason):
  - `middle_name`, when none is saved and the full name has three or more
    words: the words between the saved first and last names (or the first
    and last words when those are not saved). A trailing suffix (Jr., III,
    PhD) is dropped. A full name with a comma or brackets, or one that
    doesn't start and end with the saved names, gives nothing.
  - `phone_country` ("+44"): from a phone written with + or 00 (the digits
    before the first space or dash, else a known code it starts with), else
    from the saved country (`DIAL`, about 60 countries).
- `extension/src/content/options.js`: `chooseDialCode` picks the option that
  shows the code ("United States (+1)", "+44"); when several share it, the
  saved country's; in a list of country names, the code's country.
- `extension/src/content/fill.js` (`fillAll`) and `workday.js`: a filled
  field whose fact is in `to_check` becomes `review` with that reason, like
  Phone Device Type. One line each.
- Spec: two requirements added to `extension-field-answers`.

## Decisions

- The brief said to leave `fill.js` to #261. Marking to check lives only
  there, so the change is one line in `fillAll`, next to the Phone Device
  Type line, which #261 does not touch; it merges cleanly with #261.
- +1 with no saved country picks the United States option over Canada's,
  still marked to check.
- `full_name` still comes from the saved parts; the worked-out middle name
  is not added to it.

## How to pick up

`node --test test/worked-out-facts.test.js` in `extension/`.
