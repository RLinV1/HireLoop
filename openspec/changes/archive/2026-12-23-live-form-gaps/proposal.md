## Why

Runs of the extension against live application forms
(`extension/test/browser/live-forms.mjs`) showed places where a fill stalls,
asks for the wrong thing or names the wrong reason.

## What Changes

- Greenhouse's react-select lists are pressed open after one short wait
  instead of about 1.4 seconds; other lists keep the full wait. Live, page to
  report: bgeinc 21-23 s before and 16-18 s after, samsungresearchamerica
  29 s before and 19-20 s after.
- An option another control names as its own is never picked, and a list of
  another question that opens late is not taken for the next one.
- The live page scripts close WebSockets and share one rule for what may go
  out.
- A school is picked only under its own name (with or without SUNY words),
  searched by the short name too, and Other is taken only after a search that
  answered, never when a listed name holds the saved one. On bgeinc, whose fixed list has no Stony Brook and lists
  nothing for the typed name, School is left to the applicant.
- Location preference lists are no longer answered with the applicant's
  address; a written preference question is drafted.
- Job alert boxes are not filled or counted.
- A statement to certify that names a supervisor is called a consent, not
  "About someone else".
- A long question beside a field keeps its start.
- "(required)" in a label marks a field required, as `*` does, and is left
  out of matching.
- Paylocity's "Apply with resume" upload, which says it will automatically
  fill out the application, is left alone when the page has another resume
  upload.
- The live form runs close WebSockets, refuse a GraphQL text holding a
  mutation or subscription, turn off the page's service workers, and answer a
  page's blocked fetches locally. GET requests still go out, so what a fill
  types into a search box reaches that site; every saved value is made up.

The Paylocity fill that never reported was not the extension's fault.
Paylocity's own script reloads the page when any fetch fails
(`"Failed to fetch" === t.message && window.location.reload()`), so the test
harness's aborted POSTs reloaded it in the middle of the fill. With those
fetches answered locally the same fill finishes in 7 seconds. No control in
the extension stalled, so no time limit was added.

## Capabilities

### Modified Capabilities

- `extension-autofill`: which fields are filled and how the rest are
  explained.
