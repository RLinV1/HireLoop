# 2026-12-30: Reduce Motion on the iPhone deck

What changed (issue 592): with Reduce Motion on, the iPhone app removes a swiped card with no throw.

Decisions: Android has no change. Compose scales every animation by the phone's animator setting, so "Remove animations" already makes the throw take no time. The card still follows the finger during a drag on both phones, as that is the person's own movement.

Left: not seen on a real phone with the setting on. No automatic test: a UI test can't switch Reduce Motion on.
