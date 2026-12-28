# Tailor and Write Cover Letter work with a connected AI on the live site

## Why

The live site hides the writer choice, and its default is the local model, which does not run there. So Tailor My Resume and Write Cover Letter failed for people who had connected their own Claude or ChatGPT. The text also named only Claude.

## What Changes

- On the live site both buttons leave the work for the connected Claude or ChatGPT.
- Tailor's keyword step reads skills from the posting with no model there.
- The text names Claude or ChatGPT, and says where to connect it.

## Impact

API and website. A saved API key still writes only answers and interview prep.
