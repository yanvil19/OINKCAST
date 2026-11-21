"""
System settings: the limits and amounts Oinkcast Admins can change (DATABASE.md section 10).

One row only. Features read it through `get_system_settings()` (services.py),
never by hard-coding numbers.
"""

from django.conf import settings
from django.db import models
from django.db.models import CheckConstraint, F, Q

SINGLETON_ID = 1

# Allowed range (lowest, highest) for every number setting. Used by the
# service when the Super Admin saves changes, and as database CHECK constraints.
SETTING_RANGES: dict[str, tuple[int, int]] = {
    "daily_gift_coins": (1, 1_000),
    "welcome_coins": (0, 10_000),
    "max_coins_per_pick": (1, 1_000_000),
    "new_account_days": (0, 90),
    "new_account_max_coins_per_pick": (1, 1_000_000),
    "max_owned_rooms": (1, 20),
    "free_room_member_limit": (2, 30),
    "prediction_timer_min_seconds": (10, 3_600),
    "prediction_timer_max_seconds": (60, 2_592_000),
    "overdue_refund_days": (1, 90),
    "ai_helper_daily_limit": (0, 100),
    "minimum_age": (13, 21),
}

MAINTENANCE_MESSAGE_MAX_LENGTH = 200


def build_range_constraints() -> list[CheckConstraint]:
    """One CHECK constraint per number setting, from SETTING_RANGES."""
    constraints = []
    for field_name, (lowest, highest) in SETTING_RANGES.items():
        constraint = CheckConstraint(
            condition=Q(**{f"{field_name}__gte": lowest, f"{field_name}__lte": highest}),
            name=f"system_settings_{field_name}_in_range",
        )
        constraints.append(constraint)
    return constraints


class SystemSettings(models.Model):
    # Coins
    daily_gift_coins = models.IntegerField(default=50)
    welcome_coins = models.IntegerField(default=100)
    max_coins_per_pick = models.IntegerField(default=1_000)
    new_account_days = models.IntegerField(default=3)
    new_account_max_coins_per_pick = models.IntegerField(default=50)

    # Rooms
    max_owned_rooms = models.IntegerField(default=3)
    free_room_member_limit = models.IntegerField(default=30)

    # Predictions
    prediction_timer_min_seconds = models.IntegerField(default=30)
    prediction_timer_max_seconds = models.IntegerField(default=604_800)
    overdue_refund_days = models.IntegerField(default=7)

    # AI
    ai_helper_daily_limit = models.IntegerField(default=5)
    ai_features_enabled = models.BooleanField(default=True)

    # Accounts
    minimum_age = models.IntegerField(default=18)
    registration_open = models.BooleanField(default=True)

    # Site
    maintenance_mode = models.BooleanField(default=False)
    maintenance_message = models.CharField(max_length=MAINTENANCE_MESSAGE_MAX_LENGTH, blank=True, default="")

    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "system settings"
        verbose_name_plural = "system settings"
        constraints = [
            CheckConstraint(condition=Q(id=SINGLETON_ID), name="system_settings_single_row"),
            CheckConstraint(
                condition=Q(new_account_max_coins_per_pick__lte=F("max_coins_per_pick")),
                name="system_settings_new_account_limit_not_above_max",
            ),
            CheckConstraint(
                condition=Q(prediction_timer_max_seconds__gt=F("prediction_timer_min_seconds")),
                name="system_settings_timer_max_above_min",
            ),
            *build_range_constraints(),
        ]

    def __str__(self) -> str:
        return "Oinkcast system settings"
