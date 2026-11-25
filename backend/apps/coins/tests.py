"""Coin design tests: the AI check, what the room shows, reports and admin review."""

from typing import Any

import pytest
from django.http import HttpResponse
from django.test import Client

from apps.adminpanel import services as admin_services
from apps.adminpanel.models import AdminAuditLog
from apps.ai import services as ai_services
from apps.ai.client import AIUnavailableError
from apps.ai.models import AIUsage
from apps.coins import services as coin_services
from apps.coins.models import CoinDesign
from apps.cosmetics.catalog import DEFAULT_PALETTE, FREE_FRAME_SIZE
from apps.moderation.models import Report
from apps.rooms.errors import NotRoomOwnerError
from conftest import owner_of

PINK = DEFAULT_PALETTE.colors[0].hex
PIXEL_COUNT = FREE_FRAME_SIZE * FREE_FRAME_SIZE

AI_ALLOWED = {"verdict": "allowed", "reason": ""}
AI_FLAGGED = {"verdict": "flagged", "reason": "Looks like a rude gesture"}


def stripe_pixels(row: int) -> list[str | None]:
    """A pink stripe across one row."""
    pixels: list[str | None] = [None] * PIXEL_COUNT
    for column in range(FREE_FRAME_SIZE):
        pixels[row * FREE_FRAME_SIZE + column] = PINK
    return pixels


def heart_pixels() -> list[str | None]:
    """A simple design: a pink stripe across the middle."""
    return stripe_pixels(row=2)


def other_pixels() -> list[str | None]:
    """Another design: the stripe at the top."""
    return stripe_pixels(row=0)


def save_design(room, pixels=None, user=None) -> CoinDesign:
    return coin_services.save_coin_design(
        user=user or owner_of(room), room_id=room.pk, size=FREE_FRAME_SIZE, pixels=pixels or heart_pixels()
    )


# --- Who may save ------------------------------------------------------------


def test_only_the_owner_can_change_the_coin(make_user, make_room) -> None:
    mod = make_user()
    room = make_room(mods=(mod,))

    with pytest.raises(NotRoomOwnerError):
        save_design(room, user=mod)


# --- AI coin check ----------------------------------------------------------


def test_allowed_designs_show_right_away(make_user, make_room, fake_ai, api_client) -> None:
    calls = fake_ai(AI_ALLOWED)
    member = make_user()
    room = make_room(members=(member,))

    coin_design = save_design(room)

    assert coin_design.status == CoinDesign.Status.APPROVED
    assert calls[0]["png_image"].startswith(b"\x89PNG")
    assert AIUsage.objects.get().feature == AIUsage.Feature.COIN_CHECK
    room_response = api_client(member).get(f"/api/rooms/{room.pk}")
    assert room_response.json()["coin"]["pixels"] == heart_pixels()


def test_flagged_designs_wait_for_an_admin(make_room, fake_ai, api_client) -> None:
    fake_ai({"verdict": "flagged", "reason": "Looks like a rude gesture"})
    room = make_room()

    coin_design = save_design(room)

    assert coin_design.status == CoinDesign.Status.PENDING_REVIEW
    assert coin_design.ai_flag_reason == "Looks like a rude gesture"
    # Nobody sees it yet: the room shows the default coin.
    assert api_client(owner_of(room)).get(f"/api/rooms/{room.pk}").json()["coin"] is None


def test_designs_wait_for_an_admin_when_the_ai_is_down(make_room, fake_ai) -> None:
    fake_ai(AIUnavailableError("timeout"))
    room = make_room()

    coin_design = save_design(room)

    assert coin_design.status == CoinDesign.Status.PENDING_REVIEW
    assert coin_design.ai_flag_reason is None


def test_designs_wait_for_an_admin_when_ai_is_off(make_room) -> None:
    room = make_room()

    coin_design = save_design(room)

    assert coin_design.status == CoinDesign.Status.PENDING_REVIEW


# --- The coin the room shows ------------------------------------------------


def shown_pixels(room) -> list[str | None] | None:
    """The pixels everyone in the room sees, or None for the default coin."""
    room = type(room).objects.get(pk=room.pk)
    coin = coin_services.visible_coin(room)
    return coin["pixels"] if coin is not None else None


def test_an_edit_that_waits_keeps_the_rooms_last_coin(make_room, fake_ai) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    save_design(room)
    fake_ai(AI_FLAGGED)

    coin_design = save_design(room, pixels=other_pixels())

    assert coin_design.status == CoinDesign.Status.PENDING_REVIEW
    assert shown_pixels(room) == heart_pixels()


def test_the_owner_sees_the_edit_that_waits_and_the_coin_the_room_shows(
    make_room, fake_ai, api_client
) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    save_design(room)
    fake_ai(AI_FLAGGED)
    save_design(room, pixels=other_pixels())

    room_view = api_client(owner_of(room)).get(f"/api/rooms/{room.pk}").json()

    assert room_view["coin"]["pixels"] == heart_pixels()
    assert room_view["my_coin_design"]["pixels"] == other_pixels()
    assert room_view["my_coin_design"]["status"] == "pending_review"


def test_saving_the_shown_design_again_needs_no_review(make_room, fake_ai) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    save_design(room)
    fake_ai(AIUnavailableError("timeout"))
    save_design(room, pixels=other_pixels())

    coin_design = save_design(room, pixels=heart_pixels())

    assert coin_design.status == CoinDesign.Status.APPROVED
    assert shown_pixels(room) == heart_pixels()


# --- Endpoints --------------------------------------------------------------


def test_save_coin_endpoint_refuses_unknown_colors(make_room, api_client) -> None:
    room = make_room()
    pixels = heart_pixels()
    pixels[3] = "#00FF00"

    response = api_client(owner_of(room)).put(
        f"/api/rooms/{room.pk}/coin",
        {"size": FREE_FRAME_SIZE, "pixels": pixels},
        content_type="application/json",
    )

    assert response.status_code == 400
    assert response.json()["code"] == "invalid_design"


# --- Reports ----------------------------------------------------------------


def report_coin(client: Client, room) -> HttpResponse:
    return client.post(
        f"/api/rooms/{room.pk}/coin/report",
        {"reason": "inappropriate", "details": "Not nice"},
        content_type="application/json",
    )


def test_members_can_report_a_coin_once(make_user, make_room, fake_ai, api_client) -> None:
    fake_ai(AI_ALLOWED)
    member = make_user()
    room = make_room(members=(member,))
    save_design(room)
    client = api_client(member)

    first_response = report_coin(client, room)
    second_response = report_coin(client, room)

    assert first_response.status_code == 200
    assert second_response.status_code == 409
    assert second_response.json()["code"] == "already_reported"
    assert Report.objects.count() == 1


def test_outsiders_cannot_report_a_private_room_coin(make_user, make_room, fake_ai, api_client) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    save_design(room)

    response = report_coin(api_client(make_user()), room)

    assert response.status_code == 404


def test_a_coin_that_only_waits_for_review_cannot_be_reported(make_user, make_room, api_client) -> None:
    member = make_user()
    room = make_room(members=(member,))
    save_design(room)

    response = report_coin(api_client(member), room)

    assert response.status_code == 400
    assert response.json()["code"] == "nothing_to_report"


def test_reports_keep_the_coin_the_reporter_saw(
    make_user, make_room, fake_ai, api_client, admin_client
) -> None:
    fake_ai(AI_ALLOWED)
    member = make_user()
    room = make_room(members=(member,))
    save_design(room)
    report_coin(api_client(member), room)

    save_design(room, pixels=other_pixels())

    reports = admin_client(make_user(is_staff=True)).get("/api/admin/reports").json()["items"]
    assert reports[0]["reported_design"]["pixels"] == heart_pixels()
    assert reports[0]["design_state"] == "replaced"
    assert reports[0]["current_design"]["pixels"] == other_pixels()


# --- Admin review -----------------------------------------------------------


def review_coin(client: Client, coin_design: CoinDesign, action: str, pixels: list[Any]) -> HttpResponse:
    """Approve or reject the design with these pixels, like the dashboard does."""
    return client.post(
        f"/api/admin/coin-designs/{coin_design.pk}/{action}",
        {"pixels": pixels},
        content_type="application/json",
    )


@pytest.fixture
def reviewer(make_user, admin_client) -> Client:
    """The test client of an Oinkcast Admin."""
    return admin_client(make_user(is_staff=True))


def test_admin_approval_shows_a_waiting_design(make_room, reviewer) -> None:
    room = make_room()
    coin_design = save_design(room)

    pending = reviewer.get("/api/admin/coin-designs/pending").json()["items"]
    response = review_coin(reviewer, coin_design, "approve", pending[0]["pixels"])

    assert [item["id"] for item in pending] == [coin_design.pk]
    assert response.status_code == 200
    coin_design.refresh_from_db()
    assert coin_design.status == CoinDesign.Status.APPROVED
    assert shown_pixels(room) == heart_pixels()
    assert AdminAuditLog.objects.get().action == AdminAuditLog.Action.APPROVE_COIN


def test_admins_cannot_approve_a_design_they_have_not_seen(make_room, reviewer) -> None:
    room = make_room()
    coin_design = save_design(room)
    pending = reviewer.get("/api/admin/coin-designs/pending").json()["items"]
    save_design(room, pixels=other_pixels())

    response = review_coin(reviewer, coin_design, "approve", pending[0]["pixels"])

    assert response.status_code == 409
    assert response.json()["code"] == "design_changed"
    coin_design.refresh_from_db()
    assert coin_design.status == CoinDesign.Status.PENDING_REVIEW
    assert shown_pixels(room) is None


def test_rejecting_an_edit_keeps_the_rooms_last_coin(make_room, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    save_design(room)
    fake_ai(AI_FLAGGED)
    coin_design = save_design(room, pixels=other_pixels())

    response = review_coin(reviewer, coin_design, "reject", other_pixels())

    assert response.status_code == 200
    coin_design.refresh_from_db()
    assert coin_design.status == CoinDesign.Status.REJECTED
    assert shown_pixels(room) == heart_pixels()


def test_rejecting_the_shown_coin_brings_the_default_coin_back(make_room, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    coin_design = save_design(room)

    response = review_coin(reviewer, coin_design, "reject", heart_pixels())

    assert response.status_code == 200
    assert shown_pixels(room) is None
    assert AdminAuditLog.objects.get().action == AdminAuditLog.Action.REJECT_COIN


def test_rejecting_a_shown_coin_leaves_an_edit_that_waits_in_the_queue(make_room, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    save_design(room)
    fake_ai(AI_FLAGGED)
    coin_design = save_design(room, pixels=other_pixels())

    review_coin(reviewer, coin_design, "reject", heart_pixels())

    pending = reviewer.get("/api/admin/coin-designs/pending").json()["items"]
    assert [item["pixels"] for item in pending] == [other_pixels()]
    assert shown_pixels(room) is None


def test_the_same_design_cannot_be_rejected_twice(make_room, reviewer) -> None:
    room = make_room()
    coin_design = save_design(room)
    review_coin(reviewer, coin_design, "reject", heart_pixels())

    response = review_coin(reviewer, coin_design, "reject", heart_pixels())

    assert response.status_code == 409
    assert response.json()["code"] == "design_already_reviewed"
    assert AdminAuditLog.objects.count() == 1


# --- After a rejection ------------------------------------------------------


def test_saving_a_rejected_design_again_waits_for_an_admin(make_room, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    coin_design = save_design(room)
    review_coin(reviewer, coin_design, "reject", heart_pixels())

    saved_again = save_design(room)

    assert saved_again.status == CoinDesign.Status.PENDING_REVIEW
    assert shown_pixels(room) is None


def test_a_rejected_design_still_waits_after_another_one_was_approved(make_room, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    coin_design = save_design(room)
    review_coin(reviewer, coin_design, "reject", heart_pixels())
    save_design(room, pixels=other_pixels())
    review_coin(reviewer, coin_design, "approve", other_pixels())

    saved_again = save_design(room, pixels=heart_pixels())

    assert saved_again.status == CoinDesign.Status.PENDING_REVIEW
    assert shown_pixels(room) == other_pixels()


def test_rejecting_a_replaced_coin_makes_it_wait_when_it_comes_back(make_room, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    coin_design = save_design(room)
    save_design(room, pixels=other_pixels())

    response = review_coin(reviewer, coin_design, "reject", heart_pixels())
    saved_again = save_design(room, pixels=heart_pixels())

    assert response.status_code == 200
    assert saved_again.status == CoinDesign.Status.PENDING_REVIEW
    assert shown_pixels(room) == other_pixels()


def test_a_rejection_during_the_ai_check_still_counts(make_user, make_room, fake_ai, monkeypatch) -> None:
    fake_ai(AI_ALLOWED)
    admin = make_user(is_staff=True)
    room = make_room()
    coin_design = save_design(room)

    def reject_while_the_ai_looks(**arguments: Any) -> ai_services.CheckResult:
        admin_services.review_coin_design(
            admin=admin, coin_design_id=coin_design.pk, seen_pixels=heart_pixels(), approve=False
        )
        return ai_services.CheckResult(verdict=ai_services.Verdict.ALLOWED)

    monkeypatch.setattr(ai_services, "check_pixel_design", reject_while_the_ai_looks)

    saved_again = save_design(room)

    assert saved_again.status == CoinDesign.Status.PENDING_REVIEW
    assert shown_pixels(room) is None


def test_admins_are_told_why_a_design_waits_after_a_rejection(make_room, fake_ai, reviewer) -> None:
    fake_ai(AI_ALLOWED)
    room = make_room()
    coin_design = save_design(room)
    review_coin(reviewer, coin_design, "reject", heart_pixels())

    save_design(room, pixels=other_pixels())

    pending = reviewer.get("/api/admin/coin-designs/pending").json()["items"]
    assert pending[0]["needs_admin_review"] is True
    assert pending[0]["ai_flag_reason"] is None
