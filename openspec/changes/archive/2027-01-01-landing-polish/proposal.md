## Why

Four rough spots on the public pages: the hero's job card sat almost against the ring around it, the hero's grey background ended in a hard line in dark mode, the four feature panels opened on a finished picture that never moved, and the Extension page had a small gap above its captions and a very large one below. The "Filled" number in the extension picture was also cut in half.

## What Changes

- The hero's card sits further from the ring, and the hero's background fades into the page.
- Each feature panel plays its own step once as it opens. Panels open in 0.5 seconds instead of 0.8, and the step is done about 1.5 seconds after the panel is opened.
- The Extension page's captions have more space above and less below.
- The "Filled" number stops on a whole digit.

## Impact

`frontend/src/app/(landing)/` only. The feature pages use the same pictures, which stay still there.
