# Keeping the website and the apps in sync

The website is the main app. The Android, iPhone, Windows and Mac apps
follow it. This page is the standard: where each thing lives, who may differ,
and what a pull request must do.

## What each app is

| App             | What the user sees                        | Swipe                                             |
| --------------- | ----------------------------------------- | ------------------------------------------------- |
| Website         | The main app                              | Off. Settings > Experimental Features turns it on |
| Windows, Mac    | The website, identical, in its own window | Same as the website, same switch                  |
| Android, iPhone | Swipe first, then the website's pages     | On, the default screen                            |

Swipe on phones is the only planned difference. Any other difference is a bug.

The desktop app draws no copy of a website screen. It adds only what a
browser tab can't do: the window, the menu, the tray icon, notifications and
connecting to a server.

## Three rules

1. **Show it, don't copy it.** A page the website has is shown from the
   website. A change to it reaches every app with no app work.
2. **Send it, don't type it.** A list or a name a phone's own screen needs
   comes from the server. The website and the apps use the same list, so a new
   choice shows up with no new app version.
3. **Test it once, run it everywhere.** A rule the apps must work out
   themselves has one shared file of examples. Every app's tests run that
   file, so an app that falls behind fails its checks.

## Where each kind of change goes

| Change on the website                  | Where it is made                          | App work                    |
| -------------------------------------- | ----------------------------------------- | --------------------------- |
| A page, its layout or its words        | `frontend/`                               | None                        |
| A filter choice, preset, limit or name | `shared/app-contract.json`                | None                        |
| A new filter of a known kind           | The same file, plus the API               | None                        |
| A new kind of filter                   | The same file, plus the API               | Android and iPhone draw it  |
| How statistics or stages are counted   | `shared/parity-cases.json`                | Android and iPhone          |
| A color                                | `frontend/` tokens                        | Each phone app's theme file |
| How Swipe works                        | The website's deck, Android and iPhone    | All three                   |

- **`shared/app-contract.json`**: the Jobs page's filters (query name, title,
  kind, choices, limits), with site names and salary presets,
  and a `version`. The kinds are `many`, `one`, `pay` and `typed`.
  `options_from` names the API route that lists the choices. The API serves
  the file at `GET /app-contract`, open to anyone, and the website reads the
  same lists (`frontend/src/lib/contract-options.ts`). The phone
  apps read the route (`AppContract` in both).
- **City and Distance are on the website only** (`?near=` and `?miles=`, 2027-01-01), so it
  is not in the contract: no kind in it draws a city with a distance. Add a kind
  when the phones get it.
- **After editing a file in `shared/`, run `node shared/sync.mjs`.** It writes
  the copies each part ships, since the API and web images are built from
  separate folders. Never edit a copy. CI's Frontend job runs it with
  `--check` and fails when a copy differs.
- **`shared/parity-cases.json`**: inputs and the expected answer for saved
  filters, the pay units of a job type, start date and site names, and which
  Tracker group a stage counts in, and which typed server addresses are
  taken (`server_addresses`: a home name such as `fdnas` or `my_server`, the
  IPv6 ranges only for an IPv6 literal). `ParityTest` (Android), `ParityTests`
  (iPhone) and `frontend/src/lib/parity-cases.test.ts` run it. The website
  runs all but the saved filters, which only the phones keep, and the server
  addresses, which the desktop app's `test/server-address.test.ts` runs
  instead. Leave `.lan` names and port 80 or 443 typed out of
  `server_addresses`: iPhone refuses plain http to `.lan` (ATS), and only
  iPhone keeps a default port.

## Old apps and old servers

People update their server and their phone at different times.

- An app keeps the last contract it read, and ships with a copy for its first
  start and for a server with no `/app-contract`.
- An app skips a filter whose kind it doesn't know. It never fails on one.
- Within a `version`, choices and fields are only added. Removing or renaming
  one raises `version`, and the API keeps answering what older apps send.

## What a pull request must do

A coding agent runs the `port-sync` agent (`.claude/agents/port-sync.md`) after
every website change. It does steps 1 and 2 and reports on each app.

1. Find the change in the table above and make it in that place.
2. When the table names app work, do it in the same pull request, or open one
   for each app and link them.
3. Keep the App parity step green (CI's Frontend job, a required check). A
   copy inside an app's folder changes with `shared/`, so that app's own
   workflow runs too.
4. A planned difference between apps goes in the first table, with its reason.
