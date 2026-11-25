"""
Admin dashboard metric cards (BACKEND.md section 8, "Metrics").

Calculated with database queries and kept in the shared cache for 5 minutes,
so the dashboard stays fast. "Today" is a Manila calendar day. Emails count the
last 24 hours, matching the email guard.
"""

from datetime import timedelta
from typing import Any

from django.conf import settings
from django.core.cache import cache
from django.db.models import Count, Sum

from apps.accounts.models import EmailLog, User
from apps.ai.models import AIUsage
from apps.coins.models import CoinDesign
from apps.common import clock
from apps.frames.models import ProfileFrame
from apps.moderation.models import FlaggedContent, Report, ReviewStatus
from apps.piggybank.models import CoinLedger, PiggyBank
from apps.predictions.models import Pick, Prediction
from apps.rooms.models import Room

METRICS_CACHE_KEY = "admin_metrics_overview"
METRICS_CACHE_SECONDS = 5 * 60


def metrics_overview() -> dict[str, Any]:
    """The metric cards, from the cache when they are less than 5 minutes old."""
    cached_metrics = cache.get(METRICS_CACHE_KEY)
    if cached_metrics is not None:
        return cached_metrics
    metrics = calculate_metrics_overview()
    cache.set(METRICS_CACHE_KEY, metrics, timeout=METRICS_CACHE_SECONDS)
    return metrics


def sum_or_zero(total: int | None) -> int:
    return total if total is not None else 0


def calculate_metrics_overview() -> dict[str, Any]:
    current_time = clock.now()
    start_of_today = clock.start_of_manila_today()
    one_week_ago = current_time - timedelta(days=7)
    one_day_ago = current_time - timedelta(hours=24)

    accounts = User.objects.filter(deleted_at__isnull=True)
    rooms = Room.objects.filter(deleted_at__isnull=True)
    ledger_today = CoinLedger.objects.filter(created_at__gte=start_of_today)

    # Deleted accounts' coins can't be used, so they aren't "in circulation".
    coins_in_circulation = PiggyBank.objects.filter(user__deleted_at__isnull=True).aggregate(
        total=Sum("balance")
    )["total"]
    coins_picked_today = ledger_today.filter(reason=CoinLedger.Reason.PICK).aggregate(total=Sum("amount"))[
        "total"
    ]

    ai_uses_today = {
        row["feature"]: row["total"]
        for row in AIUsage.objects.filter(date=clock.manila_today())
        .values("feature")
        .annotate(total=Sum("count"))
    }
    emails_last_24_hours = {
        row["status"]: row["total"]
        for row in EmailLog.objects.filter(created_at__gte=one_day_ago)
        .values("status")
        .annotate(total=Count("id"))
    }

    return {
        "users": {
            "total": accounts.count(),
            "new_today": accounts.filter(date_joined__gte=start_of_today).count(),
            "active_today": accounts.filter(last_active_at__gte=start_of_today).count(),
            "active_last_7_days": accounts.filter(last_active_at__gte=one_week_ago).count(),
            "banned": accounts.filter(is_banned=True).count(),
        },
        "rooms": {
            "total": rooms.count(),
            "public": rooms.filter(visibility=Room.Visibility.PUBLIC).count(),
            "created_today": rooms.filter(created_at__gte=start_of_today).count(),
        },
        "predictions": {
            "open": Prediction.objects.filter(status=Prediction.Status.OPEN, removed_at__isnull=True).count(),
            "created_today": Prediction.objects.filter(created_at__gte=start_of_today).count(),
            "resolved_today": Prediction.objects.filter(resolved_at__gte=start_of_today).count(),
            "picks_today": Pick.objects.filter(created_at__gte=start_of_today).count(),
        },
        "coins": {
            "in_circulation": sum_or_zero(coins_in_circulation),
            # Pick ledger rows are negative, so flip the sign.
            "picked_today": -sum_or_zero(coins_picked_today),
            "gifts_collected_today": ledger_today.filter(reason=CoinLedger.Reason.DAILY_GIFT).count(),
        },
        "ai": {
            "prediction_helper_today": ai_uses_today.get(AIUsage.Feature.PREDICTION_HELPER, 0),
            "coin_checks_today": ai_uses_today.get(AIUsage.Feature.COIN_CHECK, 0),
            "frame_checks_today": ai_uses_today.get(AIUsage.Feature.FRAME_CHECK, 0),
            "text_checks_today": ai_uses_today.get(AIUsage.Feature.TEXT_MODERATION, 0),
        },
        "emails": {
            "sent_last_24_hours": emails_last_24_hours.get(EmailLog.Status.SENT, 0),
            "failed_last_24_hours": emails_last_24_hours.get(EmailLog.Status.FAILED, 0),
            "skipped_last_24_hours": emails_last_24_hours.get(EmailLog.Status.SKIPPED_LIMIT, 0),
            "daily_limit": settings.BREVO_DAILY_LIMIT,
        },
        "needs_attention": {
            "open_reports": Report.objects.filter(status=ReviewStatus.OPEN).count(),
            "pending_coin_designs": CoinDesign.objects.filter(
                status=CoinDesign.Status.PENDING_REVIEW, room__deleted_at__isnull=True
            ).count(),
            "pending_frames": ProfileFrame.objects.filter(status=ProfileFrame.Status.PENDING_REVIEW).count(),
            "open_flagged_content": FlaggedContent.objects.filter(status=ReviewStatus.OPEN).count(),
        },
        "calculated_at": current_time,
    }
