"""
Rate limits for Oinkcast's own endpoints (SECURITY.md section 7).

A simple counter per time window, kept in the shared Django cache (Redis in
production), so every server process sees the same counts. Login, sign-up and
password reset use allauth's own ACCOUNT_RATE_LIMITS instead.
"""

import time
from dataclasses import dataclass

from django.core.cache import cache

from apps.common.errors import RateLimitedError

MINUTE = 60
HOUR = 60 * MINUTE
DAY = 24 * HOUR


@dataclass(frozen=True)
class RateLimit:
    """At most `limit` actions per `window_seconds`."""

    limit: int
    window_seconds: int


# One place for every limit, so they are easy to find and adjust.
MAKE_PICK = RateLimit(limit=10, window_seconds=MINUTE)
CREATE_PREDICTION_PER_ROOM = RateLimit(limit=10, window_seconds=HOUR)
LOCK_RESOLVE_OR_CANCEL = RateLimit(limit=30, window_seconds=HOUR)
CREATE_ROOM = RateLimit(limit=3, window_seconds=DAY)
JOIN_BY_INVITE_CODE = RateLimit(limit=10, window_seconds=HOUR)
NEW_INVITE_CODE_PER_ROOM = RateLimit(limit=10, window_seconds=DAY)
SAVE_COIN_DESIGN = RateLimit(limit=10, window_seconds=HOUR)
SAVE_FRAME = RateLimit(limit=10, window_seconds=HOUR)
REPORT = RateLimit(limit=10, window_seconds=DAY)
CHANGE_USERNAME_TRIES = RateLimit(limit=10, window_seconds=HOUR)
CHECK_USERNAME = RateLimit(limit=60, window_seconds=MINUTE)
DELETE_ACCOUNT = RateLimit(limit=3, window_seconds=HOUR)
EDIT_ROOM = RateLimit(limit=30, window_seconds=HOUR)
ADMIN_WRITE = RateLimit(limit=120, window_seconds=HOUR)


def check_rate_limit(action: str, key: str | int, rate_limit: RateLimit) -> None:
    """
    Count one more `action` for `key` (a user id, room id, ...) in the current window.

    Raises RateLimitedError once the limit is passed, with the seconds until the
    window resets in `details["retry_after"]`.
    """
    current_time = int(time.time())
    window_number = current_time // rate_limit.window_seconds
    cache_key = f"rate:{action}:{key}:{window_number}"

    # add() only sets the key when it doesn't exist yet, so the first request
    # in a window starts the count at 0. The extra seconds stop it expiring early.
    cache.add(cache_key, 0, timeout=rate_limit.window_seconds + 5)
    try:
        count = cache.incr(cache_key)
    except ValueError:
        # The key expired between add() and incr(). Start the window again.
        cache.set(cache_key, 1, timeout=rate_limit.window_seconds + 5)
        count = 1

    if count > rate_limit.limit:
        window_ends_at = (window_number + 1) * rate_limit.window_seconds
        seconds_left = max(window_ends_at - current_time, 1)
        raise RateLimitedError(details={"retry_after": seconds_left})
