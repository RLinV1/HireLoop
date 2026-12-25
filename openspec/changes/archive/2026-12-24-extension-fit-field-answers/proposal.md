## Why

Three fill gaps on real application forms: a Middle Initial box got the whole middle name, a box with a maxlength got a value longer than it allows (a script's write is not stopped by maxlength, so the site could cut or refuse it), a long question such as "What city and state do you currently reside in?" was left blank, and Lever's Other website box got the portfolio a second time.

## What Changes

- A middle initial box, or a middle name box that takes one or two characters, gets the first letter of the saved middle name.
- A box with a maxlength gets a shorter form of the same fact when one fits (a phone's digits, a US phone without its leading 1, a link without https:// or www., a ZIP without its +4), else nothing, and is listed for the applicant.
- "What/which city (and state) do you currently live/reside/are located in" and "What is your current city/location" get the saved location. A question that also mentions relocation, a preference, a plan, an office, a commute or a country is not one.
- "Other website", "Other URL" and the like get the saved other link, not the portfolio.

## Impact

`extension/src/content/options.js` (`textFor`), `extension/src/content/matcher.js`, tests in `extension/test/fit-box.test.js` and `extension/test/matcher.test.js`.
