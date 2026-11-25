"""
What a player may draw with, and the rules every pixel design shares: room coins (apps/coins)
and profile frames (apps/frames). BACKEND.md section 7, SECURITY.md sections 8 and 13.

- A design fits the player's drawing kit: one of their frame sizes, colors from their palettes.
- The AI checker looks at it before it's saved. It fails safe: no answer means
  `pending_review`, never an automatic approval.
- Everyone sees the last approved design, so an edit that waits for review doesn't take it away.
- After an admin rejects a design, its owner's later ones always wait for an admin. Otherwise
  saving the rejected design again would only need the AI.

coins/services.py and frames/services.py say who may save, lock the rows and tell people about
the change.
"""

from dataclasses import dataclass
from enum import StrEnum
from typing import Any

from django.db.models import QuerySet

from apps.accounts.models import User
from apps.ai import services as ai_services
from apps.cosmetics.catalog import DEFAULT_PALETTE, FREE_FRAME_SIZE, DrawingKit
from apps.cosmetics.errors import DesignAlreadyReviewedError, DesignChangedError, InvalidDesignError
from apps.cosmetics.models import DesignTemplate, PixelDesign
from apps.cosmetics.rendering import render_design_png

AI_FLAGGED_FALLBACK_REASON = "The AI checker wants an admin to look at this design."


class DesignState(StrEnum):
    """Where a design that an admin looks at is now. The owner may have saved another since."""

    SHOWN = "shown"
    WAITING = "waiting"
    REJECTED = "rejected"
    REPLACED = "replaced"


@dataclass(frozen=True)
class CheckedDesign:
    """A design that fits its owner's drawing kit, and what the AI said about it."""

    size: int
    pixels: list[str | None]
    is_allowed_by_ai: bool
    flag_reason: str | None


# --- What a player draws with -----------------------------------------------


def drawing_kit_of(user: User) -> DrawingKit:
    """
    The frame sizes and palettes this player has. The designers offer exactly these, and every
    save is checked against them.

    V1: everyone has the free ones. 🔵 V2: add the sizes and palettes the player owns from the
    store here (DATABASE.md section 11). Nothing else has to change.
    """
    return DrawingKit(sizes=(FREE_FRAME_SIZE,), palettes=(DEFAULT_PALETTE,))


def design_templates() -> QuerySet[DesignTemplate]:
    return DesignTemplate.objects.order_by("id")


# --- Checking and saving ----------------------------------------------------


def clean_pixels(*, kit: DrawingKit, size: int, pixels: list[Any]) -> list[str | None]:
    """
    Check a design against the player's kit: one of their sizes, and only their colors. Rejects
    anything else, so nobody can upload hidden data or huge payloads (SECURITY.md section 8).
    """
    if size not in kit.sizes:
        raise InvalidDesignError("You don't have that frame size.")
    expected_pixel_count = size * size
    if len(pixels) != expected_pixel_count:
        raise InvalidDesignError(f"A {size}×{size} design needs exactly {expected_pixel_count} pixels.")

    allowed_colors = kit.allowed_colors
    cleaned_pixels: list[str | None] = []
    for color in pixels:
        if color is None:
            cleaned_pixels.append(None)
            continue
        if not isinstance(color, str) or color.upper() not in allowed_colors:
            raise InvalidDesignError("Use only colors from your palettes.")
        cleaned_pixels.append(color.upper())

    if all(color is None for color in cleaned_pixels):
        raise InvalidDesignError("Color at least one pixel.")
    return cleaned_pixels


def check_design(*, user: User, size: int, pixels: list[Any], ai_feature: str) -> CheckedDesign:
    """
    Check a design before saving it: the player's kit first, then the AI (`ai_feature` counts
    the use). Call it before the transaction: the AI is slow and must never run while holding
    row locks.
    """
    cleaned_pixels = clean_pixels(kit=drawing_kit_of(user), size=size, pixels=pixels)
    check = ai_services.check_pixel_design(
        user=user, png_bytes=render_design_png(cleaned_pixels, size), feature=ai_feature
    )
    flag_reason = None
    if check.verdict == ai_services.Verdict.FLAGGED:
        flag_reason = check.reason or AI_FLAGGED_FALLBACK_REASON
    return CheckedDesign(
        size=size,
        pixels=cleaned_pixels,
        is_allowed_by_ai=check.verdict == ai_services.Verdict.ALLOWED,
        flag_reason=flag_reason,
    )


def save_newest_design(design: PixelDesign, checked_design: CheckedDesign) -> None:
    """
    Make the checked design the newest one, and show it when nobody has to look at it first.
    The row must be locked: an admin may have approved or rejected a design while the AI was
    looking at this one.
    """
    design.size = checked_design.size
    design.pixels = checked_design.pixels

    is_already_shown = design.shown_pixels == checked_design.pixels
    can_ai_approve = not design.needs_admin_review
    if is_already_shown or (checked_design.is_allowed_by_ai and can_ai_approve):
        design.status = PixelDesign.Status.APPROVED
        design.ai_flag_reason = None
        show_newest_design(design)
    else:
        # Flagged, not checked (AI off, error or timeout), or an admin rejected a design of this
        # owner before: an admin looks at it (BACKEND.md section 7).
        design.status = PixelDesign.Status.PENDING_REVIEW
        design.ai_flag_reason = checked_design.flag_reason
    design.save()


def show_newest_design(design: PixelDesign) -> None:
    """Everyone sees the newest design from now on. The caller saves it."""
    design.shown_size = design.size
    design.shown_pixels = design.pixels


def visible_design(design: PixelDesign | None) -> dict[str, Any] | None:
    """What everyone sees: the last approved design, or None (the default design)."""
    if design is None or design.shown_pixels is None:
        return None
    return {"size": design.shown_size, "pixels": design.shown_pixels}


# --- Admin review -----------------------------------------------------------
#
# adminpanel/services.py checks admin rights and writes the audit log. The apps that own the
# designs lock the rows first. Two designs with the same pixels also have the same size, because
# a design has size × size pixels.


def design_state(design: PixelDesign, pixels: list[str | None]) -> DesignState:
    """Where this design is now. Its owner may show or wait for another one."""
    if design.shown_pixels == pixels:
        return DesignState.SHOWN
    if design.pixels != pixels:
        return DesignState.REPLACED
    if design.status == PixelDesign.Status.REJECTED:
        return DesignState.REJECTED
    return DesignState.WAITING


def approve_design(design: PixelDesign, *, seen_pixels: list[str | None]) -> None:
    """
    Show the newest design. Only if it's the one the admin saw: the owner can save another
    design while the admin looks at this one.
    """
    if design.pixels != seen_pixels:
        raise DesignChangedError()
    if design.status == PixelDesign.Status.APPROVED:
        raise DesignAlreadyReviewedError()

    design.status = PixelDesign.Status.APPROVED
    show_newest_design(design)
    design.save()


def reject_design(design: PixelDesign, *, seen_pixels: list[str | None]) -> None:
    """
    Reject the design the admin saw, waiting or already shown. A shown one goes away, and the
    default design takes its place. Either way the owner's later designs wait for an admin, even
    when they already replaced this one: swapping a reported design out, and back in later,
    doesn't help.
    """
    state = design_state(design, seen_pixels)
    has_nothing_left_to_do = state == DesignState.REPLACED and design.needs_admin_review
    if state == DesignState.REJECTED or has_nothing_left_to_do:
        raise DesignAlreadyReviewedError()

    if design.pixels == seen_pixels:
        design.status = PixelDesign.Status.REJECTED
    if design.shown_pixels == seen_pixels:
        design.shown_size = None
        design.shown_pixels = None
    design.needs_admin_review = True
    design.save()
