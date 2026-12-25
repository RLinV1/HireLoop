# Extension: a country code box the page already filled

Issue #353. `dropRepeatedCode` (`extension/src/content/fill.js`) now also reads
a code box the page set itself. The code must match exactly: "+44 1481"
(Guernsey) is not "+44". A box showing another code leaves the phone number
whole, since the phone's own code is then the only right one on the form.

Left: a code button that is not a form field (some phone widgets draw one) is
not read.
