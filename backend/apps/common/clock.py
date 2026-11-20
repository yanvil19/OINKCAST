"""
Time helpers.

Times are stored in UTC. "Today" means a calendar day in Asia/Manila
(AI daily limits, "today" metrics). See BACKEND.md section 5, "Time Zone".
"""

from datetime import date, datetime, time
from zoneinfo import ZoneInfo

from django.utils import timezone

MANILA_TIME_ZONE = ZoneInfo("Asia/Manila")


def now() -> datetime:
    """The server's current time (UTC, timezone-aware). Picks are checked against this."""
    return timezone.now()


def manila_today() -> date:
    """Today's date in Manila."""
    return timezone.localdate(timezone.now(), timezone=MANILA_TIME_ZONE)


def start_of_manila_day(day: date) -> datetime:
    """Midnight at the start of `day` in Manila, as a timezone-aware datetime."""
    return datetime.combine(day, time.min, tzinfo=MANILA_TIME_ZONE)


def start_of_manila_today() -> datetime:
    """Midnight at the start of today in Manila, as a timezone-aware datetime."""
    return start_of_manila_day(manila_today())
