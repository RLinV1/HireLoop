"""A small in-process limiter for failed attempts (password guesses, SMTP
logins). Counts per key in a sliding window and answers how long to wait.

Per process: each API worker counts on its own, and a restart forgets. That is
enough for the single-API self-hosted stack; it is a brake, not a quota.
"""

import math
import time
from collections import deque
from collections.abc import Callable

from fastapi import HTTPException, status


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
        """Count a try as failed before it is made, and answer when, for
        `forgive`. Check, then begin, with no await between: tries sent at
        once then each see the others, so they cannot all pass `check`
        while the first is still out."""
        self._recent(key)
        at = self._clock()
        self._seen.setdefault(key, deque()).append(at)
        return at

    def forgive(self, key: str, at: float) -> None:
        """Take back one try counted by `begin` at `at`: it was not refused
        (it signed in, or never reached the other side)."""
        times = self._seen.get(key)
        if times is None:
            return
        try:
            times.remove(at)
        except ValueError:
            return
        if not times:
            del self._seen[key]

    def succeeded(self, key: str) -> None:
        self._seen.pop(key, None)

    def reset(self) -> None:
        """Forget everything (tests)."""
        self._seen.clear()

    def check(self, *keys: str) -> None:
        """Raise a 429 with Retry-After when any key is blocked."""
        wait = max((self.retry_after(k) for k in keys), default=0)
        if wait:
            minutes = math.ceil(wait / 60)
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                f"Too many tries. Wait {minutes} minute{'s' if minutes != 1 else ''} and try again.",
                headers={"Retry-After": str(wait)},
            )
