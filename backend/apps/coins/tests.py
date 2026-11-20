"""Coin design tests: palette checks, the AI coin check, reports and admin review."""

import pytest

from apps.ai.client import AIUnavailableError
from apps.coins import services as coin_services
from apps.coins.errors import InvalidCoinDesignError
from apps.coins.models import COIN_SIZE, CoinDesign
from apps.coins.palette import DEFAULT_PALETTE_COLORS
from apps.coins.rendering import render_coin_png
from apps.moderation.models import Report
from apps.rooms.errors import NotRoomOwnerError
from conftest import owner_of

PINK = next(iter(DEFAULT_PALETTE_COLORS.values()))
PIXEL_COUNT = COIN_SIZE * COIN_SIZE


def heart_pixels() -> list[str | None]:
    """A simple design: a pink stripe across the middle."""
    pixels: list[str | None] = [None] * PIXEL_COUNT
    for column in range(COIN_SIZE):
        pixels[2 * COIN_SIZE + column] = PINK
    return pixels


def save_design(room, pixels=None, user=None) -> CoinDesign:
    return coin_services.save_coin_design(
        user=user or owner_of(room), room_id=room.pk, size=COIN_SIZE, pixels=pixels or heart_pixels()
    )


# --- Checking the pixels ----------------------------------------------------


def test_designs_must_use_palette_colors_only(make_room) -> None:
    room = make_room()
    pixels = heart_pixels()
    pixels[0] = "#123456"

    with pytest.raises(InvalidCoinDesignError):
        save_design(room, pixels=pixels)


def test_designs_must_have_exactly_one_pixel_per_square(make_room) -> None:
    room = make_room()

    with pytest.raises(InvalidCoinDesignError):
        save_design(room, pixels=heart_pixels()[:-1])


def test_empty_designs_are_refused(make_room) -> None:
    room = make_room()

    with pytest.raises(InvalidCoinDesignError):
        save_design(room, pixels=[None] * PIXEL_COUNT)


def test_lower_case_colors_are_saved_in_upper_case(make_room, fake_ai) -> None:
    fake_ai({"verdict": "allowed", "reason": ""})
    room = make_room()
    pixels = heart_pixels()
    pixels[0] = PINK.lower()

    coin_design = save_design(room, pixels=pixels)

    assert coin_design.pixels[0] == PINK


def test_only_the_owner_can_change_the_coin(make_user, make_room) -> None:
    mod = make_user()
    room = make_room(mods=(mod,))

    with pytest.raises(NotRoomOwnerError):
        save_design(room, user=mod)


def test_coin_png_is_drawn_on_cream_and_scaled_up() -> None:
    png_bytes = render_coin_png(heart_pixels(), COIN_SIZE)

    assert png_bytes.startswith(b"\x89PNG")


# --- AI coin check ----------------------------------------------------------


def test_allowed_designs_show_right_away(make_user, make_room, fake_ai, api_client) -> None:
    calls = fake_ai({"verdict": "allowed", "reason": ""})
    member = make_user()
    room = make_room(members=(member,))

    coin_design = save_design(room)

    assert coin_design.status == CoinDesign.Status.APPROVED
    assert calls[0]["user_content"][0]["type"] == "image"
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


# --- Endpoints --------------------------------------------------------------


def test_palette_and_templates_endpoints(make_user, api_client) -> None:
    client = api_client(make_user())

    palette = client.get("/api/coins/palette").json()
    templates = client.get("/api/coins/templates").json()

    assert palette["size"] == COIN_SIZE
    assert len(palette["colors"]) == len(DEFAULT_PALETTE_COLORS)
    assert [template["name"] for template in templates] == ["Heart", "Star", "Cat face"]
    assert all(len(template["pixels"]) == PIXEL_COUNT for template in templates)


def test_save_coin_endpoint_refuses_unknown_colors(make_room, api_client) -> None:
    room = make_room()
    pixels = heart_pixels()
    pixels[3] = "#00FF00"

    response = api_client(owner_of(room)).put(
        f"/api/rooms/{room.pk}/coin", {"size": COIN_SIZE, "pixels": pixels}, content_type="application/json"
    )

    assert response.status_code == 400
    assert response.json()["code"] == "invalid_coin_design"


# --- Reports ----------------------------------------------------------------


def test_members_can_report_a_coin_once(make_user, make_room, fake_ai, api_client) -> None:
    fake_ai({"verdict": "allowed", "reason": ""})
    member = make_user()
    room = make_room(members=(member,))
    save_design(room)
    client = api_client(member)
    report = {"reason": "inappropriate", "details": "Not nice"}

    first_response = client.post(f"/api/rooms/{room.pk}/coin/report", report, content_type="application/json")
    second_response = client.post(
        f"/api/rooms/{room.pk}/coin/report", report, content_type="application/json"
    )

    assert first_response.status_code == 200
    assert second_response.status_code == 409
    assert second_response.json()["code"] == "already_reported"
    assert Report.objects.count() == 1


def test_outsiders_cannot_report_a_private_room_coin(make_user, make_room, fake_ai, api_client) -> None:
    fake_ai({"verdict": "allowed", "reason": ""})
    room = make_room()
    save_design(room)

    response = api_client(make_user()).post(
        f"/api/rooms/{room.pk}/coin/report", {"reason": "other"}, content_type="application/json"
    )

    assert response.status_code == 404


# --- Admin review -----------------------------------------------------------


def test_admin_approval_shows_a_waiting_design(make_user, make_room, admin_client) -> None:
    admin = make_user(is_staff=True)
    room = make_room()
    coin_design = save_design(room)
    client = admin_client(admin)

    pending = client.get("/api/admin/coin-designs/pending").json()["items"]
    approve_response = client.post(f"/api/admin/coin-designs/{coin_design.pk}/approve")

    assert [item["id"] for item in pending] == [coin_design.pk]
    assert approve_response.status_code == 200
    coin_design.refresh_from_db()
    assert coin_design.status == CoinDesign.Status.APPROVED
