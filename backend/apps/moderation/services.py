"""
Moderation: AI text checks for public text, reports and the review queue.
See BACKEND.md section 7 and SECURITY.md section 13.
"""

from dataclasses import dataclass
from typing import Any

from django.db import IntegrityError, transaction
from django.db.models import QuerySet

from apps.accounts.models import User
from apps.ai import services as ai_services
from apps.coins import services as coin_services
from apps.common import clock
from apps.common.errors import ContentFlaggedError
from apps.cosmetics.models import PixelDesign
from apps.frames import services as frame_services
from apps.moderation.errors import (
    AlreadyReportedError,
    AlreadyReviewedError,
    MemberNotFoundError,
    NothingToReportError,
)
from apps.moderation.models import FlaggedContent, Report, ReviewStatus
from apps.rooms.errors import RoomNotFoundError
from apps.rooms.models import Room, RoomMembership
from apps.rooms.permissions import can_view_room


@dataclass(frozen=True)
class TextModerationResult:
    """`needs_review` is True when the AI couldn't check the text: save it and queue it."""

    needs_review: bool


def check_public_text(*, author: User, texts: list[str]) -> TextModerationResult:
    """
    Run AI text moderation before saving public text.

    - Flagged → ContentFlaggedError ("Try rewording it?"), nothing is saved.
    - AI off, error or timeout → saved, and the caller adds a FlaggedContent row.

    Call this before the database transaction: the AI is slow and must never
    run while holding row locks.
    """
    texts_to_check = [text.strip() for text in texts if text and text.strip()]
    if not texts_to_check:
        return TextModerationResult(needs_review=False)

    result = ai_services.check_text(user=author, texts=texts_to_check)
    if result.verdict == ai_services.Verdict.FLAGGED:
        raise ContentFlaggedError()
    needs_review = result.verdict == ai_services.Verdict.UNAVAILABLE
    return TextModerationResult(needs_review=needs_review)


def add_flagged_content(
    *,
    kind: str,
    author: User,
    text: str,
    room: Room | None = None,
    prediction_id: int | None = None,
) -> FlaggedContent:
    """Add text that the AI couldn't check to the admin review queue."""
    return FlaggedContent.objects.create(
        kind=kind,
        author=author,
        text=text,
        room=room,
        prediction_id=prediction_id,
        reason=FlaggedContent.Reason.AI_UNAVAILABLE,
    )


# --- Reports ----------------------------------------------------------------


def report_coin_design(*, reporter: User, room_id: int, reason: str, details: str) -> Report:
    """
    Report a room's coin design. Members can report their rooms; anyone can
    report a public room's coin (SECURITY.md section 4). One open report per
    person and room. The report keeps a copy of the coin as the room shows it now.
    """
    room = get_room_the_reporter_sees(reporter, room_id)
    return save_report(
        Report(
            reporter=reporter,
            room=room,
            target=Report.Target.COIN_DESIGN,
            reason=reason,
            details=details,
        ),
        design=coin_services.visible_coin(room),
    )


def report_frame(*, reporter: User, room_id: int, reported_user_id: int, reason: str, details: str) -> Report:
    """
    Report the frame of a player, from a room where the reporter sees them in the member list
    (the only place other players' frames show). One open report per person and player. The
    report keeps a copy of the frame as it is now.
    """
    room = get_room_the_reporter_sees(reporter, room_id)
    membership = (
        RoomMembership.objects.filter(room=room, user_id=reported_user_id)
        .select_related("user", "user__profile_frame")
        .first()
    )
    if membership is None:
        raise MemberNotFoundError()
    with transaction.atomic():
        report = save_report(
            Report(
                reporter=reporter,
                room=room,
                target=Report.Target.PROFILE_FRAME,
                reported_user=membership.user,
                reason=reason,
                details=details,
            ),
            design=frame_services.visible_frame(membership.user),
        )
        # Saving waits for an account deletion that is running. If there was one, this report
        # must not keep a copy of the drawing.
        if not RoomMembership.objects.filter(pk=membership.pk).exists():
            raise MemberNotFoundError()
    return report


def get_room_the_reporter_sees(reporter: User, room_id: int) -> Room:
    room = Room.objects.filter(pk=room_id, deleted_at__isnull=True).first()
    if room is None or not can_view_room(reporter, room):
        raise RoomNotFoundError()
    return room


def save_report(report: Report, *, design: dict[str, Any] | None) -> Report:
    """Save a new report with a copy of the design everyone sees."""
    if design is None:
        # The default design: nobody but the owner and the admins sees one that waits.
        raise NothingToReportError()

    report.details = report.details.strip()
    report.design_size = design["size"]
    report.design_pixels = design["pixels"]
    try:
        with transaction.atomic():
            report.save()
    except IntegrityError as error:
        raise AlreadyReportedError() from error
    return report


def reported_design_row(report: Report) -> PixelDesign | None:
    """The coin or frame row a report is about, or None when it's gone (a deleted account)."""
    if report.reported_user is not None:
        return frame_services.frame_of(report.reported_user)
    return coin_services.coin_design_of(report.room)


def forget_reported_frames(user: User) -> None:
    """Account deletion: reports about the player's frame stay, without their copy of the drawing."""
    Report.objects.filter(reported_user=user).update(design_size=None, design_pixels=None)


def reports_for_review(status: str | None) -> QuerySet[Report]:
    reports = Report.objects.select_related(
        "reporter", "room", "room__coin_design", "reported_user", "reported_user__profile_frame"
    )
    if status:
        reports = reports.filter(status=status)
    return reports.order_by("-created_at", "-id")


def flagged_content_for_review(status: str | None) -> QuerySet[FlaggedContent]:
    items = FlaggedContent.objects.select_related("author", "room")
    if status:
        items = items.filter(status=status)
    return items.order_by("-created_at", "-id")


def mark_report_reviewed(*, report_id: int, admin: User, new_status: str) -> Report:
    """Mark a report reviewed or dismissed. The caller writes the audit log row."""
    # The audit log row points at the player whose frame it is, so lock them first: an account
    # deletion locks the player, and then changes the reports about them.
    reported_user_id = Report.objects.filter(pk=report_id).values_list("reported_user_id", flat=True).first()
    if reported_user_id is not None:
        User.objects.select_for_update().get(pk=reported_user_id)

    report = Report.objects.select_for_update().get(pk=report_id)
    if report.status != ReviewStatus.OPEN:
        raise AlreadyReviewedError()
    report.status = new_status
    report.reviewed_by = admin
    report.reviewed_at = clock.now()
    report.save(update_fields=["status", "reviewed_by", "reviewed_at"])
    return report


def mark_flagged_content_reviewed(*, item_id: int, admin: User, new_status: str) -> FlaggedContent:
    """Mark queued text reviewed or dismissed. The caller writes the audit log row."""
    item = FlaggedContent.objects.select_for_update().get(pk=item_id)
    if item.status != ReviewStatus.OPEN:
        raise AlreadyReviewedError()
    item.status = new_status
    item.reviewed_by = admin
    item.reviewed_at = clock.now()
    item.save(update_fields=["status", "reviewed_by", "reviewed_at"])
    return item
