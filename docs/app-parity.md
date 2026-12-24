# Keeping the website and the apps in sync

The website is the main app. The Android, iPhone, Windows and Mac apps
follow it. This page is the standard: where each thing lives, who may differ,
and what a pull request must do. Status: draft, waiting for Raymond's OK. The
parts marked **to build** do not exist yet.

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

| Change on the website                  | Where it is made                          | App work                      |
| -------------------------------------- | ----------------------------------------- | ----------------------------- |
| A page, its layout or its words        | `frontend/`                               | None                          |
| A filter choice, preset, limit or name | `shared/app-contract.json` (**to build**) | None                          |
| A new filter of a known kind           | The same file, plus the API               | None                          |
| A new kind of filter                   | The same file, plus the API               | Android and iPhone draw it    |
| How statistics or stages are counted   | `shared/parity-cases.json` (**to build**) | Android and iPhone            |
| A color                                | `shared/app-contract.json`                | None after the next app build |
| How Swipe works                        | The website's deck, Android and iPhone    | All three                     |

- **`shared/app-contract.json`**: the filters (key, title, kind, choices,
  limits), site and source names, salary presets, stage names and colors, with
  a `version`. The API serves it at `GET /app-contract`, and the website
  reads the same file. The kinds are pick many, pick one, on or off, salary,
  and typed words.
- **`shared/parity-cases.json`**: inputs and the expected answer for stage
  counts, pay and date wording, filter queries and saved filters.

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
3. Keep the **App parity** check green (**to build**). It runs on every pull
   request. It fails when the website, the API or an app's bundled copy differs
   from `shared/`, and a change in `shared/` runs every app's own checks.
4. A planned difference between apps goes in the first table, with its reason.
