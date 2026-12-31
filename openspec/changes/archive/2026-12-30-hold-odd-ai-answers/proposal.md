## Why

A job posting's text reaches the AI that writes answers. With Submit Without Review on, no person reads them, so a posting could steer what is sent (issue 588).

## What Changes

- An AI answer with a link, an email address, a phone number or 12 words in a row copied from the page is not sent without a person
- The job stays Ready and says why, in the panel and on the Auto Apply page

## Impact

Extension (`question-button.js`, `main.js`, `queue.js`) and the website's `tab-reason.ts`. No migration. Port sync: Android and iPhone show website pages for this; Windows and Mac show the website.
