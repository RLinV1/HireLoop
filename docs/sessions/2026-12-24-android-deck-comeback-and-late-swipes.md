# 2026-12-24: Android, reload when back in front and refill after late swipes

Round 2 of the Dec 24 audit (Raymond: "keep working on iterating and fixing stuff"). Closes #288 and #290.

## Changed

- #288, matching iOS (#277): back in front (the activity's `ON_START` after an `ON_STOP`; the first start after sign-in is skipped, since sign-in just loaded), `AppViewModel.cameBack` reloads an empty deck with nothing coming (`DeckState.needsReload`) and, when the Auto Apply tab is showing, reads its statistics and switches again. Cards on the deck stay. A failed load keeps its reason in `DeckState.loadError` until a load works; the empty deck says "Couldn't load your matches." with it, as iOS does.
- #290: `SwipeDeck` counts swipes started and landed. A refill that read the server while a swipe was on its way doesn't set `exhausted` when it found nothing new; the swipe's own post-write refill reads again. While writes are on their way and the deck is empty, the screen shows the spinner (`DeckState.writing`).
- Found while writing #290's test: a refill asked for while another was dealing (two swipes landing close together) read again once the deck was full, saw only the cards just dealt and marked the deck done, so the deck stopped refilling and later said "seen every match" while the server had more. A non-forced refill now reads nothing when the deck already has `refillBelow` cards.

## Decisions

- "Back in front" is `ON_START` after `ON_STOP`, not every `ON_RESUME`: a dialog or the permission sheet resumes the activity without it leaving the screen, and iOS uses `willEnterForeground`, which is the same moment.
- `load()` on coming back doesn't clear the cards seen this session (as iOS): it finds new postings, not jobs already passed over. A new Date Posted or filter choice still deals a fresh deck.

## Checked

- `./gradlew :core:test -Phireloop.coreOnly=true --max-workers=1`: 89 tests pass, five new. The two refill tests fail with the old refill logic.
- The app only builds in CI (Google's Maven is blocked here).

## Open

- Coming back from the background needs a real phone (or an emulator test that adds a posting on the server mid-test) to see end to end.
