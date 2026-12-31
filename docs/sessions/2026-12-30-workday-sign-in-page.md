# Workday's sign-in page (2026-12-30)

- Raymond saw Add to Tracker on a listed M&T Bank job, and no filling after signing in to it.
- Cause, from the code and his screenshots: `/login?redirect=<application>` named no job. The server's lookup found none, and `followTab` keeps only `/apply` addresses. M&T's live form also shows its sign-in in place at `/apply/...`, which was already followed.
- Fix: `jobPage` in `extension/src/background.js`, used by `pageOf`, `workdayApplication` and `trackPage`. `senderPage` (site accounts, codes) keeps the real address.
- The fill still starts only from a press on Fill.

Left: sign in to a real Workday application with the new build.
