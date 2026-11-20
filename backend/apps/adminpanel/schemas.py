"""Request and response shapes for the Oinkcast Admin dashboard."""

from datetime import date, datetime
from typing import Any, Literal

from ninja import Field, Schema

from apps.accounts.models import User
from apps.adminpanel.models import AdminAuditLog
from apps.coins import services as coin_services
from apps.common.schemas import UserSummary, user_summary
from apps.moderation.models import FlaggedContent, Report
from apps.piggybank.models import CoinLedger
from apps.rooms.models import Room
from apps.sitesettings.models import MAINTENANCE_MESSAGE_MAX_LENGTH, SETTING_RANGES, SystemSettings
from apps.sitesettings.services import EDITABLE_SETTINGS

REASON_INPUT_MAX_LENGTH = 500
LARGEST_COIN_ADJUSTMENT = 1_000_000

ReviewOutcome = Literal["reviewed", "dismissed"]
UserFilter = Literal["banned", "unverified", "new", "deleted"]


# --- Requests ---------------------------------------------------------------


class ReasonRequest(Schema):
    reason: str = Field(..., min_length=1, max_length=REASON_INPUT_MAX_LENGTH)


class AdjustCoinsRequest(Schema):
    """Positive adds coins, negative removes them. Only for fixing mistakes."""

    amount: int = Field(..., ge=-LARGEST_COIN_ADJUSTMENT, le=LARGEST_COIN_ADJUSTMENT)
    reason: str = Field(..., min_length=1, max_length=REASON_INPUT_MAX_LENGTH)


class ResolveRequest(Schema):
    status: ReviewOutcome


class UpdateSettingsRequest(Schema):
    """Only the settings that are sent are changed."""

    daily_gift_coins: int | None = None
    welcome_coins: int | None = None
    max_coins_per_pick: int | None = None
    new_account_days: int | None = None
    new_account_max_coins_per_pick: int | None = None
    max_owned_rooms: int | None = None
    free_room_member_limit: int | None = None
    prediction_timer_min_seconds: int | None = None
    prediction_timer_max_seconds: int | None = None
    overdue_refund_days: int | None = None
    ai_helper_daily_limit: int | None = None
    minimum_age: int | None = None
    ai_features_enabled: bool | None = None
    registration_open: bool | None = None
    maintenance_mode: bool | None = None
    maintenance_message: str | None = Field(None, max_length=MAINTENANCE_MESSAGE_MAX_LENGTH)


# --- Responses --------------------------------------------------------------


class RoomReference(Schema):
    id: int
    name: str
    visibility: str
    is_deleted: bool


class AdminUserRow(Schema):
    id: int
    username: str
    email: str
    is_banned: bool
    is_admin: bool
    is_super_admin: bool
    is_deleted: bool
    joined_at: datetime
    last_active_at: datetime | None
    balance: int


class AdminLedgerEntry(Schema):
    """Admins also see who made an adjustment and why."""

    id: int
    amount: int
    reason: str
    balance_after: int
    prediction_id: int | None
    admin: UserSummary | None
    note: str
    created_at: datetime


class AuditLogEntryView(Schema):
    id: int
    admin: UserSummary
    action: str
    target_user: UserSummary | None
    target_room: RoomReference | None
    target_prediction_id: int | None
    details: dict[str, Any]
    reason: str
    created_at: datetime


class AdminUserDetail(AdminUserRow):
    avatar_url: str | None
    email_verified: bool
    login_providers: list[str]
    has_two_factor: bool
    banned_reason: str | None
    deleted_at: datetime | None
    last_gift_at: datetime | None
    is_new_account: bool
    owned_rooms: list[RoomReference]
    room_count: int
    pick_count: int
    recent_ledger: list[AdminLedgerEntry]
    recent_admin_actions: list[AuditLogEntryView]


class AdjustCoinsResponse(Schema):
    balance_before: int
    balance_after: int


class ReportView(Schema):
    id: int
    room: RoomReference
    reporter: UserSummary
    reason: str
    details: str
    status: str
    created_at: datetime
    reviewed_at: datetime | None
    coin_design_id: int | None
    coin_status: str | None
    coin_pixels: list[str | None] | None


class PendingCoinDesignView(Schema):
    id: int
    room: RoomReference
    size: int
    pixels: list[str | None]
    ai_flag_reason: str | None
    updated_at: datetime


class FlaggedContentView(Schema):
    id: int
    kind: str
    author: UserSummary
    room: RoomReference | None
    prediction_id: int | None
    text: str
    reason: str
    status: str
    created_at: datetime
    reviewed_at: datetime | None


class SettingsView(Schema):
    values: dict[str, Any]
    # [lowest, highest] for every number setting, so forms can check input.
    ranges: dict[str, list[int]]
    maintenance_message_max_length: int
    updated_at: datetime
    updated_by: UserSummary | None


class SettingsChangeResponse(SettingsView):
    changed: dict[str, dict[str, Any]]


class AdminView(Schema):
    id: int
    username: str
    email: str
    is_super_admin: bool
    has_two_factor: bool


class UserMetrics(Schema):
    total: int
    new_today: int
    active_today: int
    active_last_7_days: int
    banned: int


class RoomMetrics(Schema):
    total: int
    public: int
    created_today: int


class PredictionMetrics(Schema):
    open: int
    created_today: int
    resolved_today: int
    picks_today: int


class CoinMetrics(Schema):
    in_circulation: int
    picked_today: int
    gifts_collected_today: int


class AIMetrics(Schema):
    prediction_helper_today: int
    coin_checks_today: int
    text_checks_today: int


class EmailMetrics(Schema):
    sent_last_24_hours: int
    failed_last_24_hours: int
    skipped_last_24_hours: int
    daily_limit: int


class AttentionMetrics(Schema):
    open_reports: int
    pending_coin_designs: int
    open_flagged_content: int


class MetricsOverview(Schema):
    users: UserMetrics
    rooms: RoomMetrics
    predictions: PredictionMetrics
    coins: CoinMetrics
    ai: AIMetrics
    emails: EmailMetrics
    needs_attention: AttentionMetrics
    calculated_at: datetime


class AuditLogFilters(Schema):
    admin: int | None = None
    action: str | None = None
    user: int | None = None
    from_date: date | None = Field(None, alias="from")
    to_date: date | None = Field(None, alias="to")


# --- Builders ---------------------------------------------------------------


def build_room_reference(room: Room) -> dict[str, Any]:
    return {"id": room.pk, "name": room.name, "visibility": room.visibility, "is_deleted": room.is_deleted}


def build_admin_user_row(user: User) -> dict[str, Any]:
    return {
        "id": user.pk,
        "username": user.username,
        "email": user.email,
        "is_banned": user.is_banned,
        "is_admin": user.is_oinkcast_admin,
        "is_super_admin": user.is_superuser,
        "is_deleted": user.is_deleted,
        "joined_at": user.date_joined,
        "last_active_at": user.last_active_at,
        "balance": user.piggy_bank.balance,
    }


def build_admin_ledger_entry(entry: CoinLedger) -> dict[str, Any]:
    return {
        "id": entry.pk,
        "amount": entry.amount,
        "reason": entry.reason,
        "balance_after": entry.balance_after,
        "prediction_id": entry.prediction_id,
        "admin": user_summary(entry.admin) if entry.admin is not None else None,
        "note": entry.note,
        "created_at": entry.created_at,
    }


def build_audit_log_entry(entry: AdminAuditLog) -> dict[str, Any]:
    return {
        "id": entry.pk,
        "admin": user_summary(entry.admin),
        "action": entry.action,
        "target_user": user_summary(entry.target_user) if entry.target_user is not None else None,
        "target_room": build_room_reference(entry.target_room) if entry.target_room is not None else None,
        "target_prediction_id": entry.target_prediction_id,
        "details": entry.details,
        "reason": entry.reason,
        "created_at": entry.created_at,
    }


def build_report_view(report: Report) -> dict[str, Any]:
    coin_design = coin_services.coin_design_of(report.room)
    return {
        "id": report.pk,
        "room": build_room_reference(report.room),
        "reporter": user_summary(report.reporter),
        "reason": report.reason,
        "details": report.details,
        "status": report.status,
        "created_at": report.created_at,
        "reviewed_at": report.reviewed_at,
        "coin_design_id": coin_design.pk if coin_design is not None else None,
        "coin_status": coin_design.status if coin_design is not None else None,
        "coin_pixels": coin_design.pixels if coin_design is not None else None,
    }


def build_flagged_content_view(item: FlaggedContent) -> dict[str, Any]:
    return {
        "id": item.pk,
        "kind": item.kind,
        "author": user_summary(item.author),
        "room": build_room_reference(item.room) if item.room is not None else None,
        "prediction_id": item.prediction_id,
        "text": item.text,
        "reason": item.reason,
        "status": item.status,
        "created_at": item.created_at,
        "reviewed_at": item.reviewed_at,
    }


def build_settings_view(system_settings: SystemSettings) -> dict[str, Any]:
    values = {field_name: getattr(system_settings, field_name) for field_name in EDITABLE_SETTINGS}
    ranges = {field_name: [lowest, highest] for field_name, (lowest, highest) in SETTING_RANGES.items()}
    updated_by = system_settings.updated_by
    return {
        "values": values,
        "ranges": ranges,
        "maintenance_message_max_length": MAINTENANCE_MESSAGE_MAX_LENGTH,
        "updated_at": system_settings.updated_at,
        "updated_by": user_summary(updated_by) if updated_by is not None else None,
    }
