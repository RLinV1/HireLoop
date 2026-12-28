# Submit Without Review

## Why

Submit for Me leaves a queued job to the person when HireLoop AI wrote an answer or the form has more than one step. Raymond asked for a setting, off by default, that sends queued applications with no one stepping in.

## What Changes

- Settings > Auto Apply gets Submit Without Review, off by default.
- With it on, queued jobs go in with answers HireLoop AI wrote, and Workday forms are taken from step to step and submitted.
- A CAPTCHA, a code, a password box, a question with no known answer or a draft with a blank still waits.

## Impact

One new column (migration a7d2c9e4b610, default false), the settings API, the website's Settings and the extension.
