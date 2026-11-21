"""
Reading and changing system settings.

`get_system_settings()` is the one cached getter every feature uses. It is kept
in the shared cache for 60 seconds and cleared when the Super Admin saves changes
(BACKEND.md section 5, "System Settings").
"""

from typing import Any

from django.core.cache import cache
from django.db import transaction

from apps.common.errors import MaintenanceModeError
from apps.sitesettings.errors import InvalidSettingError
from apps.sitesettings.models import (
    MAINTENANCE_MESSAGE_MAX_LENGTH,
    SETTING_RANGES,
    SINGLETON_ID,
    SystemSettings,
)

SETTINGS_CACHE_KEY = "system_settings"
SETTINGS_CACHE_SECONDS = 60

BOOLEAN_SETTINGS = ("ai_features_enabled", "registration_open", "maintenance_mode")
TEXT_SETTINGS = ("maintenance_message",)
EDITABLE_SETTINGS = (*SETTING_RANGES.keys(), *BOOLEAN_SETTINGS, *TEXT_SETTINGS)


def get_system_settings() -> SystemSettings:
    """The current settings (cached for 60 seconds). Creates the row with defaults if needed."""
    cached_settings = cache.get(SETTINGS_CACHE_KEY)
    if cached_settings is not None:
        return cached_settings

    system_settings, _created = SystemSettings.objects.get_or_create(id=SINGLETON_ID)
    cache.set(SETTINGS_CACHE_KEY, system_settings, timeout=SETTINGS_CACHE_SECONDS)
    return system_settings


def clear_system_settings_cache() -> None:
    cache.delete(SETTINGS_CACHE_KEY)


def ensure_not_in_maintenance() -> None:
    """
    Maintenance mode pauses picks, gifts, room creation and new predictions.
    Resolving and cancelling still work, so coins don't get stuck.
    """
    if get_system_settings().maintenance_mode:
        raise MaintenanceModeError()


def validate_setting_changes(current: SystemSettings, changes: dict[str, Any]) -> None:
    """Check every changed value is allowed (DATABASE.md section 10). Raises InvalidSettingError."""
    for field_name, new_value in changes.items():
        if field_name not in EDITABLE_SETTINGS:
            raise InvalidSettingError(f"'{field_name}' is not a setting.", field_name=field_name)

        if field_name in SETTING_RANGES:
            lowest, highest = SETTING_RANGES[field_name]
            is_whole_number = isinstance(new_value, int) and not isinstance(new_value, bool)
            if not is_whole_number or not lowest <= new_value <= highest:
                raise InvalidSettingError(
                    f"Must be a whole number from {lowest:,} to {highest:,}.",
                    field_name=field_name,
                )

        if field_name in BOOLEAN_SETTINGS and not isinstance(new_value, bool):
            raise InvalidSettingError("Must be true or false.", field_name=field_name)

        is_bad_text = not isinstance(new_value, str) or len(new_value) > MAINTENANCE_MESSAGE_MAX_LENGTH
        if field_name in TEXT_SETTINGS and is_bad_text:
            raise InvalidSettingError(
                f"Must be text of at most {MAINTENANCE_MESSAGE_MAX_LENGTH} characters.",
                field_name=field_name,
            )

    # Rules that compare two settings use the new value where there is one.
    def value_after_change(field_name: str) -> Any:
        return changes.get(field_name, getattr(current, field_name))

    if value_after_change("new_account_max_coins_per_pick") > value_after_change("max_coins_per_pick"):
        raise InvalidSettingError(
            "The new-account limit can't be above the normal coins per pick limit.",
            field_name="new_account_max_coins_per_pick",
        )
    if value_after_change("prediction_timer_max_seconds") <= value_after_change(
        "prediction_timer_min_seconds"
    ):
        raise InvalidSettingError(
            "The longest timer must be longer than the shortest timer.",
            field_name="prediction_timer_max_seconds",
        )


def update_system_settings(*, changes: dict[str, Any], updated_by: Any) -> dict[str, dict[str, Any]]:
    """
    Save new setting values. Must run inside the caller's transaction (the admin
    service writes the audit log row in the same transaction).

    Returns {field_name: {"old": ..., "new": ...}} for the values that changed.
    """
    system_settings, _created = SystemSettings.objects.select_for_update().get_or_create(id=SINGLETON_ID)
    validate_setting_changes(system_settings, changes)

    changed_values: dict[str, dict[str, Any]] = {}
    for field_name, new_value in changes.items():
        old_value = getattr(system_settings, field_name)
        if old_value == new_value:
            continue
        changed_values[field_name] = {"old": old_value, "new": new_value}
        setattr(system_settings, field_name, new_value)

    if changed_values:
        system_settings.updated_by = updated_by
        system_settings.save()
        transaction.on_commit(clear_system_settings_cache)

    return changed_values
