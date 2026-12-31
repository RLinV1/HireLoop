## Why

Two or more offers had to be compared somewhere else, and nothing reminded the person of the day to answer (issue 580).

## What Changes

- An Offers page puts each offer beside the others: base pay, bonus, location, start date, the day to answer by and notes
- The Tracker links to it once there is an offer, and so does the application's page
- Home shows the nearest day to answer by, before any other notice
- The Calendar has an Answer By entry

## Impact

A nullable `offer` column on `job_applications` (migration `d74a0f2b5c81`), one route, the Offers page, Home and the Tracker. Port sync: the phones show the website's Tracker; Windows and Mac show the website.
