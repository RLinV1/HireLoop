## 1. Change

- [x] 1.1 `WebSignOut` (Android core, iOS HireLoopCore): the request, the cookies it carries, a send that never throws
- [x] 1.2 Android `leave()` sends it with the cookies read before they are cleared, and removes waiting downloads
- [x] 1.3 iOS `leave()` reads the cookies, clears the data store, then sends it
- [x] 1.4 Unit tests, docs, spec and session note (iOS as its own requirement: the tab requirement would pass 500 characters)
