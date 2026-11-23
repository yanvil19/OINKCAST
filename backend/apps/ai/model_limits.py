"""
Keeps each Gemini model under its free tier limits (BACKEND.md section 7).

The counts live in the shared Django cache (Redis in production), so every
server process sees the same numbers:
- requests and tokens in the current minute
- requests in the current Google day (Google's daily limits reset at midnight Pacific time)

These counts are only our own guess: Google counts per project, and its minute
isn't exactly our minute. So when Google itself says a model is at a limit, or
the model doesn't answer, the model "rests": it's skipped until the rest ends.
"""

from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.core.cache import cache

from apps.ai.model_list import AIModel
from apps.common import clock

# Google resets the free tier's daily limits at midnight in this time zone.
GOOGLE_DAY_TIME_ZONE = ZoneInfo("America/Los_Angeles")

MINUTE = 60
HOUR = 60 * MINUTE
DAY = 24 * HOUR
# Counters live a little longer than their window, so they can't expire early.
EXTRA_SECONDS_TO_KEEP_COUNTERS = 5 * MINUTE


def has_room_for_one_more_request(model: AIModel) -> bool:
    """True when the model isn't resting and our counts are under all three of its limits."""
    if cache.get(resting_key(model)):
        return False

    is_under_requests_per_minute = read_counter(requests_this_minute_key(model)) < model.requests_per_minute
    is_under_tokens_per_minute = read_counter(tokens_this_minute_key(model)) < model.tokens_per_minute
    is_under_requests_per_day = read_counter(requests_today_key(model)) < model.requests_per_day
    return is_under_requests_per_minute and is_under_tokens_per_minute and is_under_requests_per_day


def count_request(model: AIModel) -> None:
    """Count one request, before it's sent, so other requests at the same time see it."""
    add_to_counter(requests_this_minute_key(model), 1, keep_for_seconds=MINUTE)
    # A day can have 25 hours when the clocks change, so keep the day counter an hour longer.
    add_to_counter(requests_today_key(model), 1, keep_for_seconds=DAY + HOUR)


def count_tokens(model: AIModel, token_count: int) -> None:
    """Count the tokens of an answer (Google counts the question and the answer together)."""
    if token_count > 0:
        add_to_counter(tokens_this_minute_key(model), token_count, keep_for_seconds=MINUTE)


def rest_model(model: AIModel, seconds: int) -> None:
    """Skip this model for the next `seconds`."""
    cache.set(resting_key(model), True, timeout=seconds)


def seconds_until_google_day_ends() -> int:
    """Seconds until midnight Pacific time, when Google gives every model a new daily limit."""
    google_now = clock.now().astimezone(GOOGLE_DAY_TIME_ZONE)
    next_day = google_now.date() + timedelta(days=1)
    next_midnight = datetime.combine(next_day, time.min, tzinfo=GOOGLE_DAY_TIME_ZONE)
    seconds_left = int((next_midnight - google_now).total_seconds())
    return max(seconds_left, 1)


# --- Counters ---------------------------------------------------------------


def requests_this_minute_key(model: AIModel) -> str:
    return f"ai-model:{model.model_id}:requests:minute:{current_minute_number()}"


def tokens_this_minute_key(model: AIModel) -> str:
    return f"ai-model:{model.model_id}:tokens:minute:{current_minute_number()}"


def requests_today_key(model: AIModel) -> str:
    google_today = clock.now().astimezone(GOOGLE_DAY_TIME_ZONE).date()
    return f"ai-model:{model.model_id}:requests:day:{google_today.isoformat()}"


def resting_key(model: AIModel) -> str:
    return f"ai-model:{model.model_id}:resting"


def current_minute_number() -> int:
    """Which minute it is (minutes since 1970), so each minute gets its own counter."""
    return int(clock.now().timestamp()) // MINUTE


def read_counter(cache_key: str) -> int:
    return cache.get(cache_key, 0)


def add_to_counter(cache_key: str, amount: int, *, keep_for_seconds: int) -> None:
    """Add `amount` to a counter in the cache, starting it at 0 if it doesn't exist yet."""
    timeout = keep_for_seconds + EXTRA_SECONDS_TO_KEEP_COUNTERS
    # add() only sets the key when it doesn't exist yet. incr() then adds safely,
    # even when two server processes count at the same time.
    cache.add(cache_key, 0, timeout=timeout)
    try:
        cache.incr(cache_key, amount)
    except ValueError:
        # The key expired between add() and incr(). Start it again.
        cache.set(cache_key, amount, timeout=timeout)
