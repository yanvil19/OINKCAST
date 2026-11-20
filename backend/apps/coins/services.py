"""
Coin designs (BACKEND.md section 7, SECURITY.md section 8).

- Only the room owner saves the design.
- Exactly 6 × 6 pixels in V1, every color from the default palette or transparent.
- The AI checker looks at it before it's saved. It fails safe: no answer means
  `pending_review`, never an automatic approval.
"""

from typing import Any

from django.db import transaction
from django.db.models import QuerySet

from apps.accounts.models import User
from apps.ai import services as ai_services
from apps.coins.errors import CoinDesignAlreadyReviewedError, CoinDesignNotFoundError, InvalidCoinDesignError
from apps.coins.models import COIN_SIZE, CoinDesign, CoinTemplate
from apps.coins.palette import ALLOWED_COIN_COLORS, DEFAULT_PALETTE_ID
from apps.coins.rendering import render_coin_png
from apps.realtime import broadcast
from apps.rooms.errors import RoomNotFoundError
from apps.rooms.models import Room
from apps.rooms.permissions import Role, require_room_role

AI_FLAGGED_FALLBACK_REASON = "The AI checker wants an admin to look at this coin."


# --- Reading ----------------------------------------------------------------


def coin_design_of(room: Room) -> CoinDesign | None:
    """The room's coin design, or None when it uses the default coin."""
    try:
        return room.coin_design
    except CoinDesign.DoesNotExist:
        return None


def visible_coin(room: Room) -> dict[str, Any] | None:
    """What everyone sees: the design only when approved, otherwise None (the default coin)."""
    coin_design = coin_design_of(room)
    if coin_design is None or coin_design.status != CoinDesign.Status.APPROVED:
        return None
    return {"size": coin_design.size, "pixels": coin_design.pixels}


def starter_templates() -> QuerySet[CoinTemplate]:
    return CoinTemplate.objects.order_by("id")


def coin_designs_waiting_for_review() -> QuerySet[CoinDesign]:
    """Pending designs of rooms that still exist, oldest first, for the admin queue."""
    return (
        CoinDesign.objects.filter(status=CoinDesign.Status.PENDING_REVIEW, room__deleted_at__isnull=True)
        .select_related("room")
        .order_by("updated_at", "id")
    )


# --- Saving -----------------------------------------------------------------


def clean_pixels(pixels: list[Any], size: int) -> list[str | None]:
    """
    Check the design: the right size and only allowed colors. Rejects anything
    else, so nobody can upload hidden data or huge payloads (SECURITY.md section 8).
    """
    if size != COIN_SIZE:
        raise InvalidCoinDesignError(f"Coins are {COIN_SIZE}×{COIN_SIZE} pixels.")
    expected_pixel_count = size * size
    if len(pixels) != expected_pixel_count:
        raise InvalidCoinDesignError(f"A coin needs exactly {expected_pixel_count} pixels.")

    cleaned_pixels: list[str | None] = []
    for color in pixels:
        if color is None:
            cleaned_pixels.append(None)
            continue
        if not isinstance(color, str) or color.upper() not in ALLOWED_COIN_COLORS:
            raise InvalidCoinDesignError("Use only colors from the palette.")
        cleaned_pixels.append(color.upper())

    if all(color is None for color in cleaned_pixels):
        raise InvalidCoinDesignError("Color at least one pixel.")
    return cleaned_pixels


def save_coin_design(*, user: User, room_id: int, size: int, pixels: list[Any]) -> CoinDesign:
    """Save the room's coin design (owner only), after the AI check."""
    room = Room.objects.filter(pk=room_id, deleted_at__isnull=True).first()
    if room is None:
        raise RoomNotFoundError()
    require_room_role(user, room, Role.OWNER)
    cleaned_pixels = clean_pixels(pixels, size)

    # The AI runs before the transaction, never while holding row locks.
    check = ai_services.check_coin_design(user=user, png_bytes=render_coin_png(cleaned_pixels, size))
    if check.verdict == ai_services.Verdict.ALLOWED:
        new_status = CoinDesign.Status.APPROVED
        flag_reason = None
    elif check.verdict == ai_services.Verdict.FLAGGED:
        new_status = CoinDesign.Status.PENDING_REVIEW
        flag_reason = check.reason or AI_FLAGGED_FALLBACK_REASON
    else:
        # AI off, error or timeout: an admin looks at it (BACKEND.md section 7).
        new_status = CoinDesign.Status.PENDING_REVIEW
        flag_reason = None

    with transaction.atomic():
        room = Room.objects.select_for_update().filter(pk=room_id, deleted_at__isnull=True).first()
        if room is None:
            raise RoomNotFoundError()
        require_room_role(user, room, Role.OWNER)

        coin_design, _created = CoinDesign.objects.select_for_update().get_or_create(
            room=room,
            defaults={"size": size, "pixels": cleaned_pixels, "palette": DEFAULT_PALETTE_ID},
        )
        coin_design.size = size
        coin_design.pixels = cleaned_pixels
        coin_design.palette = DEFAULT_PALETTE_ID
        coin_design.status = new_status
        coin_design.ai_flag_reason = flag_reason
        coin_design.save()
        broadcast.send_room_event_after_commit(room.pk, "room_updated", {"room_id": room.pk})
    return coin_design


# --- Admin review -----------------------------------------------------------


def set_coin_design_status(*, coin_design_id: int, approve: bool) -> CoinDesign:
    """
    Approve or reject a design (Oinkcast Admin). A rejected design shows the
    default coin. An approved design can be rejected later after a report.
    adminpanel/services.py checks admin rights and writes the audit log.
    """
    coin_design = CoinDesign.objects.select_for_update().filter(pk=coin_design_id).first()
    if coin_design is None:
        raise CoinDesignNotFoundError()

    new_status = CoinDesign.Status.APPROVED if approve else CoinDesign.Status.REJECTED
    if coin_design.status == new_status:
        raise CoinDesignAlreadyReviewedError()

    coin_design.status = new_status
    coin_design.save(update_fields=["status", "updated_at"])
    broadcast.send_room_event_after_commit(
        coin_design.room_id, "room_updated", {"room_id": coin_design.room_id}
    )
    return coin_design
