"""
Moderation: AI text checks for public text, reports and the review queue.
See BACKEND.md section 7 and SECURITY.md section 13.
"""

from dataclasses import dataclass

from django.db import IntegrityError, transaction
from django.db.models import QuerySet

from apps.accounts.models import User
from apps.ai import services as ai_services
from apps.coins.models import CoinDesign
from apps.common import clock
from apps.common.errors import ContentFlaggedError
from apps.moderation.errors import AlreadyReportedError, AlreadyReviewedError, NothingToReportError
from apps.moderation.models import FlaggedContent, Report, ReviewStatus
from apps.rooms.errors import RoomNotFoundError
from apps.rooms.models import Room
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
    person and room.
    """
    room = Room.objects.filter(pk=room_id, deleted_at__isnull=True).first()
    if room is None or not can_view_room(reporter, room):
        raise RoomNotFoundError()
    if not CoinDesign.objects.filter(room=room).exists():
        raise NothingToReportError()

    try:
        with transaction.atomic():
            return Report.objects.create(
                reporter=reporter,
                room=room,
                target=Report.Target.COIN_DESIGN,
                reason=reason,
                details=details.strip(),
            )
    except IntegrityError as error:
        raise AlreadyReportedError() from error


def reports_for_review(status: str | None) -> QuerySet[Report]:
    reports = Report.objects.select_related("reporter", "room", "room__coin_design")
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
