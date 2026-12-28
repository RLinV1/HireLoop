# Fix what real forms got wrong, and save the home address's city and county

## Why

We filled real job postings with a made-up applicant, and Raymond tested Workday and Oracle by hand. Oracle lost the picked country and city while the panel said they were filled. Workday left out a company and most skills, did not fill the next step after a page load, and left a "read and accept" box unticked. Address forms used the big city of the profile's location, not the city the person lives in, and County had no saved answer. The home page did not say which hiring systems were tested.

## What Changes

- Oracle's lists keep their answers, the address boxes that appear after the country are filled, and a dropped or wrong answer is listed under Needs you.
- My Profile's Address answers get City and County beside the street and the ZIP or postal code. An empty City uses the location's city.
- Workday: the closest skill is picked to check, up to 30 skills, and the next step fills after a page load.
- A "Company - Role" title is split into its two boxes, in the import and on forms.
- BambooHR's lists, a phone box with another country's code, unnamed uploads and several look-alike questions are handled.
- Oracle: its choice answers are read, and Full Name on the disability form is filled to check.
- Saved answers replace what a site put in a box by itself, on every hiring system. What the applicant typed stays.
- Links get `https://`, unnamed licenses Oracle reads from a resume are removed, and a box about the accuracy of answers is no longer ticked.
- The home page lists the hiring systems tested on real postings and those still being tested. The list leaves `/demo`.

## Impact

Extension, backend (two new keys in the answers' JSON, no migration), website.
