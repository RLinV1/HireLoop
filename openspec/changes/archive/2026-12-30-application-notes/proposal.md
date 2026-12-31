## Why

There was nowhere to keep a recruiter's name, a referral, interview feedback or the pay discussed (issue 577).

## What Changes

- A Notes box on an application's page, saved as the person types
- Notes are the last column of Export CSV

## Impact

A nullable `notes` column on `job_applications` (migration `b52e8d0f3a69`), one API route, the application page and the CSV. Port sync: the phone apps show the website's page for an application; Windows and Mac show the website.
