"""
Profile frames: the pixel picture a player draws for themselves. Checked, shown and reviewed
like room coins (the shared rules are in cosmetics/services.py). Each player saves only their own.
"""

from typing import Any

from django.db import transaction
from django.db.models import QuerySet

from apps.accounts.models import User
from apps.ai.models import AIUsage
from apps.cosmetics import services as cosmetics_services
from apps.cosmetics.errors import DesignNotFoundError
from apps.frames.models import ProfileFrame

# --- Reading ----------------------------------------------------------------


def frame_of(user: User) -> ProfileFrame | None:
    """The player's frame, or None when they never drew one."""
    try:
        return user.profile_frame
    except ProfileFrame.DoesNotExist:
        return None


def visible_frame(user: User) -> dict[str, Any] | None:
    """What other players see: the last approved frame, or None (the default frame)."""
    return cosmetics_services.visible_design(frame_of(user))


def frames_waiting_for_review() -> QuerySet[ProfileFrame]:
    """Pending frames, oldest first, for the admin queue. Deleted accounts have no frame."""
    return (
        ProfileFrame.objects.filter(status=ProfileFrame.Status.PENDING_REVIEW)
        .select_related("user")
        .order_by("updated_at", "id")
    )


# --- Saving -----------------------------------------------------------------


def save_frame(*, user: User, size: int, pixels: list[Any]) -> ProfileFrame:
    """Save my own frame, after the same checks a room coin gets."""
    checked_frame = cosmetics_services.check_design(
        user=user, size=size, pixels=pixels, ai_feature=AIUsage.Feature.FRAME_CHECK
    )

    with transaction.atomic():
        # The user first, then the frame, in the same order as a review and an account deletion.
        locked_user = User.objects.select_for_update().get(pk=user.pk)
        if locked_user.is_deleted:
            # Deleted while the AI was looking: a deleted account keeps no drawing.
            raise DesignNotFoundError()
        frame, _created = ProfileFrame.objects.select_for_update().get_or_create(
            user=locked_user, defaults={"size": checked_frame.size, "pixels": checked_frame.pixels}
        )
        cosmetics_services.save_newest_design(frame, checked_frame)
    return frame


def delete_frame(user: User) -> None:
    """Account deletion: the drawing goes with the rest of the personal data."""
    ProfileFrame.objects.filter(user=user).delete()


# --- Admin review -----------------------------------------------------------
#
# adminpanel/services.py checks admin rights and writes the audit log.


def approve_frame(*, frame_id: int, seen_pixels: list[str | None]) -> ProfileFrame:
    """Show the player's newest frame, if it's the one the admin saw."""
    frame = lock_frame(frame_id)
    cosmetics_services.approve_design(frame, seen_pixels=seen_pixels)
    return frame


def reject_frame(*, frame_id: int, seen_pixels: list[str | None]) -> ProfileFrame:
    """Reject the frame the admin saw. The player's later ones wait for an admin."""
    frame = lock_frame(frame_id)
    cosmetics_services.reject_design(frame, seen_pixels=seen_pixels)
    return frame


def lock_frame(frame_id: int) -> ProfileFrame:
    """
    Lock a frame for a decision, its user first. The audit log row points at the user, so
    locking only the frame could deadlock with an account deletion.
    """
    user_id = ProfileFrame.objects.filter(pk=frame_id).values_list("user_id", flat=True).first()
    if user_id is None:
        raise DesignNotFoundError()
    User.objects.select_for_update().get(pk=user_id)
    frame = ProfileFrame.objects.select_for_update().filter(pk=frame_id).first()
    if frame is None:
        # The account was deleted while we waited for the lock.
        raise DesignNotFoundError()
    return frame
