"""A small in-process limiter for public forms (the waitlist, the connector's
sign-up). Counts per key in a sliding window and answers how long to wait.

Per process: each API worker counts on its own, and a restart forgets. A limit
on passwords or codes uses `shared_limit.py`, which does neither.
"""

import math
import time
from collections import deque
from collections.abc import Callable


class FailedAttempts:
    def __init__(
        self,
        limit: int = 5,
        window_seconds: float = 900,
        clock: Callable[[], float] = time.monotonic,
    ):
        self.limit = limit
        self.window = window_seconds
        self._clock = clock
        self._seen: dict[str, deque[float]] = {}
        self._since_sweep = 0

    def _recent(self, key: str) -> int:
        times = self._seen.get(key)
        if times is None:
            return 0
        cutoff = self._clock() - self.window
        while times and times[0] <= cutoff:
            times.popleft()
        if not times:
            del self._seen[key]
        return len(times)

    def blocked(self, key: str) -> bool:
        return self._recent(key) >= self.limit

    def retry_after(self, key: str) -> int:
        """Whole seconds until `key` may try again (0 when it may now)."""
        if not self.blocked(key):
            return 0
        oldest_that_counts = self._seen[key][len(self._seen[key]) - self.limit]
        return max(1, math.ceil(oldest_that_counts + self.window - self._clock()))

    def failed(self, key: str) -> None:
        self.begin(key)

    def begin(self, key: str) -> float:
        """Count a try before it is made, and answer when. Check, then begin,
        with no await between: tries sent at once then each see the others."""
        self._recent(key)
        self._sweep()
        at = self._clock()
        self._seen.setdefault(key, deque()).append(at)
        return at

    #: Every this many tries, keys whose tries have all left the window are
    #: dropped. A key was pruned only when it came back, so emails and
    #: addresses tried once stayed in memory until a restart.
    SWEEP_EVERY = 256

    def _sweep(self) -> None:
        self._since_sweep += 1
        if self._since_sweep < self.SWEEP_EVERY:
            return
        self._since_sweep = 0
        for key in list(self._seen):
            self._recent(key)

    def reset(self) -> None:
        """Forget everything (tests)."""
        self._seen.clear()
