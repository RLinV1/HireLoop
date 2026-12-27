# Faster extension tests (2026-12-27)

**Asked:** Raymond saw `npm run test:coverage` take 11m 43s in CI and chose to
speed it up instead of removing it.

**Found:** `workday.test.js` took 10m 38s. A profile of one test showed about
24 of its 28 seconds idle, waiting on the timers that stand in for Workday's
slow lists. Tests in one file run one after another by default.

**Changed:** those tests now sit in `describe(..., { concurrency: 8 })`, and the
shared-list tests in `form-safety.test.js` run together. The waits stay real,
since they are what the tests check. Eight finished sooner than four on a
Windows laptop (162 s against 235 s, one run each).

**Left:** the Workday tests now fill one processor core. To go lower, split the
file.
