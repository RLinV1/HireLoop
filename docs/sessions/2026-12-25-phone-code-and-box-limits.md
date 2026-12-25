# 2026-12-25: Phone code once, box limits said, country lists searched by name

Closes #283, #303 and #304 in `extension/`.

- #283: `options.limitFor` gives a box's maxlength when the saved answer has
  words but no shorter form fits. The panel then says "This box takes at most
  N characters, and your saved answer is longer".
- #303: `fill.dropRepeatedCode` runs after each `fillAll` and once more after
  every `fillPage` pass. A phone box on the same form as a country code box
  the fill set (filled or to check) gets `phone_national`, the number without
  the code it is written with (`profile.nationalNumber`). It also runs for a
  box marked `autocomplete="tel-national"`; `tel-country-code` now maps to
  `phone_country`. Not when the page itself wrote "+44" into the phone box
  after the code was picked (result `coded`): that page wants it inline. A
  phone written without a code, or with a code other than the one the code
  box got, is left whole. The shorter text goes through `fitBox` again.
- #304: `searchesFor` types `phone_country_name` first (the saved country
  when its code matches, else the code's first country, short names spelled
  out: USA is United States), then the code.
- #305 is another helper's (backend and frontend). The extension reads
  `profile.phone_country` only if the server sends it (`profile.savedDial`:
  "+44", "44", "United Kingdom" or "United Kingdom (+44)"); a saved one wins
  and is not marked to check.
- Audit find: a drafted answer (`fillAnswer`) skipped the box's maxlength,
  since a script's value isn't limited. `draftWords` asks for at least 20
  words, so a 50 character box got about 120. `cutTo` cuts it at the last
  whole sentence that fits, else the last whole word.

Tests: `extension/test/phone-country.test.js`.

Left: a code box the page itself had already set (kept, not filled) doesn't
count, so the phone keeps its code there. If #305 saves the phone country in
another shape (an ISO code such as GB), `savedDial` needs that shape added.
