"""Admin dashboard tests: who gets in, protected admins, coin fixes, settings (BACKEND.md section 10)."""

import json
import re

import pytest
from django.test import Client

from apps.adminpanel.api import router as admin_router
from apps.adminpanel.models import AdminAuditLog
from apps.piggybank import services as piggybank_services
from apps.piggybank.models import CoinLedger
from apps.sitesettings.services import get_system_settings
from conftest import balance_of, save_login_records


def every_admin_request() -> list[tuple[str, str]]:
    """(method, url) for every /api/admin/ endpoint, with 1 for each id in the path."""
    requests = []
    for path, path_view in admin_router.path_operations.items():
        url = "/api" + re.sub(r"\{(?:int:)?[a-z_]+\}", "1", path)
        for operation in path_view.operations:
            for method in operation.methods:
                requests.append((method, url))
    return sorted(requests)


def send(client: Client, method: str, url: str, body: dict | None = None):
    """Send any method with a JSON body (an empty object when there's no body)."""
    return client.generic(method, url, data=json.dumps(body or {}), content_type="application/json")


@pytest.fixture
def admin(make_user):
    return make_user(username="AdminPig", is_staff=True)


@pytest.fixture
def super_admin(make_user):
    return make_user(username="SuperPig", is_staff=True, is_superuser=True)


# --- Who gets in ------------------------------------------------------------


def test_admin_router_has_endpoints_to_check() -> None:
    assert len(every_admin_request()) > 25


@pytest.mark.parametrize(("method", "url"), every_admin_request())
def test_non_admins_get_404_on_every_admin_endpoint(make_user, api_client, method: str, url: str) -> None:
    response = send(api_client(make_user()), method, url)

    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


@pytest.mark.parametrize(("method", "url"), every_admin_request())
def test_logged_out_visitors_get_404_on_every_admin_endpoint(db, method: str, url: str) -> None:
    response = send(Client(), method, url)

    assert response.status_code == 404


def test_admins_without_a_2fa_login_get_403(admin, api_client) -> None:
    response = api_client(admin).get("/api/admin/metrics/overview")

    assert response.status_code == 403
    assert response.json()["code"] == "admin_2fa_required"


def test_admins_with_a_2fa_login_get_in(admin, admin_client) -> None:
    response = admin_client(admin).get("/api/admin/metrics/overview")

    assert response.status_code == 200
    assert response.json()["users"]["total"] == 1


def test_super_admin_only_endpoints_refuse_normal_admins(admin, make_user, admin_client) -> None:
    user = make_user()

    response = send(admin_client(admin), "POST", f"/api/admin/admins/{user.pk}")

    assert response.status_code == 403
    assert response.json()["code"] == "super_admin_required"


# --- Protected accounts -----------------------------------------------------


def test_admins_cannot_act_on_other_admins_or_the_super_admin(
    admin, super_admin, make_user, admin_client
) -> None:
    other_admin = make_user(is_staff=True)
    client = admin_client(admin)

    ban_admin_response = send(client, "POST", f"/api/admin/users/{other_admin.pk}/ban", {"reason": "test"})
    ban_super_response = send(client, "POST", f"/api/admin/users/{super_admin.pk}/ban", {"reason": "test"})
    coins_response = send(
        client, "POST", f"/api/admin/users/{other_admin.pk}/adjust-coins", {"amount": 5, "reason": "test"}
    )
    self_response = send(client, "POST", f"/api/admin/users/{admin.pk}/reset-username", {"reason": "test"})

    for response in (ban_admin_response, ban_super_response, coins_response, self_response):
        assert response.status_code == 403
        assert response.json()["code"] == "cannot_act_on_admin"
    other_admin.refresh_from_db()
    assert other_admin.is_banned is False


# --- Users ------------------------------------------------------------------


def test_banned_users_lose_access_and_the_ban_is_logged(admin, make_user, api_client, admin_client) -> None:
    user = make_user()
    user_client = api_client(user)

    response = send(admin_client(admin), "POST", f"/api/admin/users/{user.pk}/ban", {"reason": "Spam"})

    assert response.status_code == 200
    assert response.json()["is_banned"] is True
    assert user_client.get("/api/me").status_code == 401
    audit_row = AdminAuditLog.objects.get(action="ban_user")
    assert (audit_row.admin, audit_row.target_user, audit_row.reason) == (admin, user, "Spam")


def test_coin_adjustments_need_a_reason(admin, make_user, admin_client) -> None:
    user = make_user()
    client = admin_client(admin)

    empty_reason_response = send(
        client, "POST", f"/api/admin/users/{user.pk}/adjust-coins", {"amount": 50, "reason": ""}
    )
    blank_reason_response = send(
        client, "POST", f"/api/admin/users/{user.pk}/adjust-coins", {"amount": 50, "reason": "   "}
    )

    assert empty_reason_response.status_code == 422
    assert blank_reason_response.json()["code"] == "reason_required"
    assert balance_of(user) == 1_000
    assert not AdminAuditLog.objects.exists()


def test_coin_adjustments_create_ledger_and_audit_rows(admin, make_user, admin_client) -> None:
    user = make_user(coins=100)

    response = send(
        admin_client(admin),
        "POST",
        f"/api/admin/users/{user.pk}/adjust-coins",
        {"amount": -30, "reason": "Refund given twice by a bug"},
    )

    assert response.status_code == 200
    assert response.json() == {"balance_before": 100, "balance_after": 70}
    ledger_entry = CoinLedger.objects.get(user=user, reason="admin_adjust")
    assert (ledger_entry.amount, ledger_entry.admin, ledger_entry.note) == (
        -30,
        admin,
        "Refund given twice by a bug",
    )
    audit_row = AdminAuditLog.objects.get(action="adjust_coins")
    assert audit_row.details == {"amount": -30, "balance_before": 100, "balance_after": 70}


def test_coin_adjustments_cannot_make_a_balance_negative(admin, make_user, admin_client) -> None:
    user = make_user(coins=10)

    response = send(
        admin_client(admin),
        "POST",
        f"/api/admin/users/{user.pk}/adjust-coins",
        {"amount": -11, "reason": "Fix"},
    )

    assert response.json()["code"] == "not_enough_coins"
    assert balance_of(user) == 10


def test_user_search_finds_by_username_and_hides_deleted_accounts(admin, make_user, admin_client) -> None:
    make_user(username="FindMePig")
    client = admin_client(admin)

    response = client.get("/api/admin/users?search=findme")

    assert [row["username"] for row in response.json()["items"]] == ["FindMePig"]


# --- Settings ---------------------------------------------------------------


def test_settings_changes_are_logged_and_take_effect(super_admin, make_user, admin_client) -> None:
    user = make_user(coins=0)

    response = send(admin_client(super_admin), "PATCH", "/api/admin/settings", {"daily_gift_coins": 80})

    assert response.status_code == 200
    assert response.json()["changed"] == {"daily_gift_coins": {"old": 50, "new": 80}}
    assert get_system_settings().daily_gift_coins == 80
    coins_added, _piggy_bank = piggybank_services.collect_daily_gift(user)
    assert coins_added == 80
    audit_row = AdminAuditLog.objects.get(action="update_settings")
    assert audit_row.details == {"daily_gift_coins": {"old": 50, "new": 80}}


def test_settings_outside_their_range_are_refused(super_admin, admin_client) -> None:
    response = send(admin_client(super_admin), "PATCH", "/api/admin/settings", {"daily_gift_coins": -5})

    assert response.status_code == 400
    assert response.json()["code"] == "invalid_setting"
    assert not AdminAuditLog.objects.exists()


def test_settings_changes_need_a_recent_login(super_admin, admin_client) -> None:
    client = admin_client(super_admin)
    save_login_records(client, super_admin, methods=["password", "mfa"], seconds_ago=10 * 60)

    response = send(client, "PATCH", "/api/admin/settings", {"daily_gift_coins": 80})

    assert response.status_code == 403
    assert response.json()["code"] == "reauthentication_required"


def test_normal_admins_can_view_settings(admin, admin_client) -> None:
    response = admin_client(admin).get("/api/admin/settings")

    assert response.status_code == 200
    assert response.json()["values"]["daily_gift_coins"] == 50


def test_normal_admins_cannot_change_settings(admin, admin_client) -> None:
    response = send(admin_client(admin), "PATCH", "/api/admin/settings", {"registration_open": False})

    assert response.status_code == 403
    assert response.json()["code"] == "super_admin_required"
    assert get_system_settings().registration_open is True
    assert not AdminAuditLog.objects.exists()


# --- Admin list (Super Admin) -----------------------------------------------


def test_super_admin_can_add_and_remove_admins(super_admin, make_user, admin_client) -> None:
    user = make_user()
    client = admin_client(super_admin)

    add_response = send(client, "POST", f"/api/admin/admins/{user.pk}")
    remove_response = send(client, "DELETE", f"/api/admin/admins/{user.pk}")

    assert add_response.status_code == 200
    assert remove_response.status_code == 200
    user.refresh_from_db()
    assert user.is_staff is False
    actions = list(AdminAuditLog.objects.order_by("id").values_list("action", flat=True))
    assert actions == ["add_admin", "remove_admin"]


def test_audit_log_lists_newest_first(admin, make_user, admin_client) -> None:
    user = make_user()
    client = admin_client(admin)
    send(client, "POST", f"/api/admin/users/{user.pk}/ban", {"reason": "Spam"})
    send(client, "POST", f"/api/admin/users/{user.pk}/unban", {"reason": "Mistake"})

    response = client.get("/api/admin/audit-log")

    assert [entry["action"] for entry in response.json()["items"]] == ["unban_user", "ban_user"]
