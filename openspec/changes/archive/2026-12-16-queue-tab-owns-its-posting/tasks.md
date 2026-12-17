## 1. Fix

- [x] 1.1 Read the job posting id from a hiring system's address (`postingOf`)
- [x] 1.2 A queue tab owns a page only on its sites and, where the address names one, the same posting (`ownsPage`)
- [x] 1.3 `openJob`, `isQueueTab` and `filled` take the page's address; the worker passes it
- [x] 1.4 The page at the Submit press decides which job the submit finishes
- [x] 1.5 Do not fill another posting on the same hiring system in a queue tab

## 2. Tests and docs

- [x] 2.1 Test: a tab moved to another posting or site no longer speaks for its job
- [x] 2.2 Test: a submit on another posting never marks the queued job as submitted
- [x] 2.3 README Auto Apply rule
