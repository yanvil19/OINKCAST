"""Request and response shapes for reports."""

from typing import Literal

from ninja import Field, Schema

from apps.moderation.models import REPORT_DETAILS_MAX_LENGTH

ReportReason = Literal["inappropriate", "hateful", "sexual", "other"]


class ReportCoinDesignRequest(Schema):
    reason: ReportReason
    details: str = Field("", max_length=REPORT_DETAILS_MAX_LENGTH)
