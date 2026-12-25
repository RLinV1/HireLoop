# 2026-12-25: the extension fills the saved work location

Raymond picked this follow-up to #339. A question asking where the applicant
will work from (Ashby's "Where do you plan on working from (for payroll tax
purposes)?") now gets `profile.work_location`. With none saved it gets the
home location, marked to check.

- `matcher.js` has the new key `work_location`. Office, preferred place,
  relocation and "after graduation" questions stay out of it, and so does a
  bare "Work location", which may mean the job's.
- `fill.js` fills it as `location`, with the city, state and country read from
  the work location, so a list never falls back to the home country.

Left: a text box asking only for the state or country worked from still follows
the older State and Country rules (home). Checked against the saved copy of a
live Ashby form, not a live site.
