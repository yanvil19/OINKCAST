"""
Pixel design tests: what a player may draw with, the picture the AI gets, and that bigger sizes
and more palettes work everywhere once a player has them (🔵 V2 store).
"""

from io import BytesIO
from typing import Any

import pytest
from django.db import IntegrityError, transaction
from django.test import Client
from PIL import Image, ImageColor

from apps.accounts.models import User
from apps.coins import services as coin_services
from apps.coins.models import CoinDesign
from apps.cosmetics import services as cosmetics_services
from apps.cosmetics.catalog import (
    BIGGEST_FRAME_SIZE,
    DEFAULT_PALETTE,
    FREE_FRAME_SIZE,
    DrawingKit,
    Palette,
    PaletteColor,
)
from apps.cosmetics.errors import InvalidDesignError
from apps.cosmetics.rendering import (
    CREAM_BACKGROUND,
    DARK_BACKGROUND,
    PIXEL_SCALE,
    render_design_png,
)
from apps.frames import services as frame_services
from conftest import owner_of

FREE_KIT = DrawingKit(sizes=(FREE_FRAME_SIZE,), palettes=(DEFAULT_PALETTE,))
PINK = DEFAULT_PALETTE.colors[0].hex
WHITE = "#FFFFFF"

BIG_SIZE = 10
NEON_GREEN = "#39FF14"
NEON_PALETTE = Palette(id="neon", name="Neon", colors=(PaletteColor("Neon green", NEON_GREEN),))

AI_ALLOWED = {"verdict": "allowed", "reason": ""}


def filled_pixels(size: int, color: str = PINK) -> list[str | None]:
    return [color] * (size * size)


def clean(pixels: list[Any], size: int = FREE_FRAME_SIZE) -> list[str | None]:
    return cosmetics_services.clean_pixels(kit=FREE_KIT, size=size, pixels=pixels)


# --- Checking the pixels ----------------------------------------------------


def test_designs_use_only_colors_from_the_players_palettes() -> None:
    pixels = filled_pixels(FREE_FRAME_SIZE)
    pixels[0] = "#123456"

    with pytest.raises(InvalidDesignError):
        clean(pixels)


@pytest.mark.parametrize("not_a_color", [7, True, ["#A888B5"], {"hex": "#A888B5"}, "", "red"])
def test_anything_that_is_not_a_color_is_refused(not_a_color: Any) -> None:
    pixels: list[Any] = filled_pixels(FREE_FRAME_SIZE)
    pixels[0] = not_a_color

    with pytest.raises(InvalidDesignError):
        clean(pixels)


def test_designs_have_exactly_one_pixel_per_square() -> None:
    too_few_pixels = filled_pixels(FREE_FRAME_SIZE)[:-1]

    with pytest.raises(InvalidDesignError):
        clean(too_few_pixels)


@pytest.mark.parametrize("size", [6, 7, 9, 10, 16])
def test_sizes_the_player_does_not_have_are_refused(size: int) -> None:
    with pytest.raises(InvalidDesignError):
        clean(filled_pixels(size), size=size)


def test_empty_designs_are_refused() -> None:
    with pytest.raises(InvalidDesignError):
        clean([None] * (FREE_FRAME_SIZE * FREE_FRAME_SIZE))


def test_lower_case_colors_are_saved_in_upper_case() -> None:
    cleaned_pixels = clean(filled_pixels(FREE_FRAME_SIZE, PINK.lower()))

    assert set(cleaned_pixels) == {PINK}


def test_the_database_refuses_sizes_outside_the_range(make_room) -> None:
    room = make_room()
    too_big = BIGGEST_FRAME_SIZE + 1

    with pytest.raises(IntegrityError), transaction.atomic():
        CoinDesign.objects.create(room=room, size=too_big, pixels=filled_pixels(too_big))


# --- The picture the AI gets ------------------------------------------------


@pytest.mark.parametrize("size", [FREE_FRAME_SIZE, BIG_SIZE])
def test_the_picture_shows_the_design_on_a_light_and_a_dark_background(size: int) -> None:
    design_width = size * PIXEL_SCALE
    pixels: list[str | None] = [None] * (size * size)
    pixels[0] = WHITE

    image = Image.open(BytesIO(render_design_png(pixels, size)))

    assert image.size == (2 * design_width, design_width)
    second_pixel = PIXEL_SCALE
    white = ImageColor.getrgb(WHITE)
    assert image.getpixel((0, 0)) == white
    assert image.getpixel((second_pixel, 0)) == ImageColor.getrgb(CREAM_BACKGROUND)
    assert image.getpixel((design_width, 0)) == white
    assert image.getpixel((design_width + second_pixel, 0)) == ImageColor.getrgb(DARK_BACKGROUND)


# --- The drawing kit --------------------------------------------------------


def test_everyone_draws_on_8x8_with_the_free_palette(make_user, api_client) -> None:
    kit = api_client(make_user()).get("/api/me/drawing-kit").json()

    assert kit["sizes"] == [8]
    assert [palette["name"] for palette in kit["palettes"]] == ["Pastel"]
    assert len(kit["palettes"][0]["colors"]) == len(DEFAULT_PALETTE.colors)


def test_the_starter_templates_fit_the_free_kit(make_user, api_client) -> None:
    kit = api_client(make_user()).get("/api/me/drawing-kit").json()

    assert [template["name"] for template in kit["templates"]] == ["Heart", "Star", "Cat face", "Piggy"]
    for template in kit["templates"]:
        assert clean(template["pixels"], size=template["size"]) == template["pixels"]


def test_visitors_have_no_drawing_kit(client: Client, db: Any) -> None:
    response = client.get("/api/me/drawing-kit")

    assert response.status_code == 401


# --- A bigger kit (🔵 V2: from the store) -------------------------------------


@pytest.fixture
def give_bigger_kit(monkeypatch: pytest.MonkeyPatch):
    """Give one player a 10×10 frame and another palette, as if they bought them."""

    def give(lucky_player: User) -> None:
        def kit_of(user: User) -> DrawingKit:
            if user.pk == lucky_player.pk:
                return DrawingKit(sizes=(FREE_FRAME_SIZE, BIG_SIZE), palettes=(DEFAULT_PALETTE, NEON_PALETTE))
            return FREE_KIT

        monkeypatch.setattr(cosmetics_services, "drawing_kit_of", kit_of)

    return give


def mixed_big_pixels() -> list[str | None]:
    """A 10×10 design with colors from two palettes."""
    pixels = filled_pixels(BIG_SIZE)
    pixels[0] = NEON_GREEN
    return pixels


def test_the_kit_lists_everything_the_player_has(make_user, api_client, give_bigger_kit) -> None:
    player = make_user()
    give_bigger_kit(player)

    kit = api_client(player).get("/api/me/drawing-kit").json()

    assert kit["sizes"] == [8, 10]
    assert [palette["name"] for palette in kit["palettes"]] == ["Pastel", "Neon"]


def test_a_player_with_a_bigger_kit_draws_a_bigger_frame(
    make_user, api_client, fake_ai, give_bigger_kit
) -> None:
    calls = fake_ai(AI_ALLOWED)
    player = make_user()
    give_bigger_kit(player)

    response = api_client(player).put(
        "/api/me/frame", {"size": BIG_SIZE, "pixels": mixed_big_pixels()}, content_type="application/json"
    )

    assert response.status_code == 200
    assert response.json()["status"] == "approved"
    assert frame_services.visible_frame(User.objects.get(pk=player.pk)) == {
        "size": BIG_SIZE,
        "pixels": mixed_big_pixels(),
    }
    picture = Image.open(BytesIO(calls[0]["png_image"]))
    assert picture.size == (2 * BIG_SIZE * PIXEL_SCALE, BIG_SIZE * PIXEL_SCALE)


def test_a_player_with_a_bigger_kit_draws_a_bigger_coin(make_room, api_client, give_bigger_kit) -> None:
    room = make_room()
    give_bigger_kit(owner_of(room))

    response = api_client(owner_of(room)).put(
        f"/api/rooms/{room.pk}/coin",
        {"size": BIG_SIZE, "pixels": mixed_big_pixels()},
        content_type="application/json",
    )

    assert response.status_code == 200
    assert response.json()["size"] == BIG_SIZE


@pytest.mark.parametrize(
    ("size", "pixels"),
    [(BIG_SIZE, filled_pixels(BIG_SIZE)), (FREE_FRAME_SIZE, filled_pixels(FREE_FRAME_SIZE, NEON_GREEN))],
    ids=["another player's size", "another player's palette"],
)
def test_what_one_player_has_does_not_count_for_others(
    make_user, api_client, give_bigger_kit, size: int, pixels: list[str | None]
) -> None:
    give_bigger_kit(make_user())
    other_player = make_user()

    response = api_client(other_player).put(
        "/api/me/frame", {"size": size, "pixels": pixels}, content_type="application/json"
    )

    assert response.status_code == 400
    assert response.json()["code"] == "invalid_design"


def test_coins_drawn_before_8x8_frames_still_show(make_user, make_room, api_client) -> None:
    member = make_user()
    room = make_room(members=(member,))
    old_pixels = filled_pixels(6)
    CoinDesign.objects.create(
        room=room,
        size=6,
        pixels=old_pixels,
        status=CoinDesign.Status.APPROVED,
        shown_size=6,
        shown_pixels=old_pixels,
    )

    room_view = api_client(member).get(f"/api/rooms/{room.pk}").json()

    assert room_view["coin"] == {"size": 6, "pixels": old_pixels}
    assert coin_services.visible_coin(room) == {"size": 6, "pixels": old_pixels}
