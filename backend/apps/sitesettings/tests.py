"""System settings tests: allowed ranges and the rules between settings (DATABASE.md section 10)."""

import pytest

from apps.sitesettings.errors import InvalidSettingError
from apps.sitesettings.services import get_system_settings, validate_setting_changes


@pytest.mark.parametrize(
    "changes",
    [
        {"daily_gift_coins": -1},
        {"daily_gift_coins": True},
        {"daily_gift_coins": "50"},
        {"registration_open": "yes"},
        {"maintenance_message": "x" * 1_000},
        {"not_a_setting": 1},
        {"new_account_max_coins_per_pick": 2_000},
        {"prediction_timer_min_seconds": 700_000},
    ],
)
def test_bad_setting_values_are_refused(db, changes: dict) -> None:
    with pytest.raises(InvalidSettingError):
        validate_setting_changes(get_system_settings(), changes)


def test_good_setting_values_are_accepted(db) -> None:
    validate_setting_changes(
        get_system_settings(),
        {"daily_gift_coins": 80, "maintenance_mode": True, "maintenance_message": "Back soon!"},
    )


def test_settings_row_is_created_with_the_defaults(db) -> None:
    system_settings = get_system_settings()

    assert system_settings.daily_gift_coins == 50
    assert system_settings.welcome_coins == 100
    assert system_settings.minimum_age == 18
    assert system_settings.registration_open is True
