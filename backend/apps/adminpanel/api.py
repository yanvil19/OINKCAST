"""
Oinkcast Admin endpoints at /api/admin/ (BACKEND.md section 4, "Oinkcast Admin").

The whole router uses OinkcastAdminAuth: non-admins get 404, admins without a
2FA session get 403 admin_2fa_required. Super-Admin-only endpoints also call
require_super_admin(). Every write is rate limited and logged in AdminAuditLog.
Dangerous actions (deleting accounts, changing settings or admins) need a
login or re-login in the last 5 minutes (SECURITY.md section 22).
"""

from typing import Any, Literal

from allauth.account.models import EmailAddress
from django.http import HttpRequest
from ninja import Query, Router

from apps.accounts.allauth_bridge import has_recent_login, has_two_factor, login_providers
from apps.accounts.errors import ReauthenticationRequiredError
from apps.accounts.models import User
from apps.adminpanel import services as admin_services
from apps.adminpanel.metrics import metrics_overview
from apps.adminpanel.models import AdminAuditLog
from apps.adminpanel.permissions import oinkcast_admin_auth, require_super_admin
from apps.adminpanel.schemas import (
    AdjustCoinsRequest,
    AdjustCoinsResponse,
    AdminUserDetail,
    AdminUserRow,
    AdminView,
    AuditLogEntryView,
    AuditLogFilters,
    FlaggedContentView,
    MetricsOverview,
    PendingCoinDesignView,
    PendingFrameView,
    ReasonRequest,
    ReportView,
    ResolveRequest,
    SettingsChangeResponse,
    SettingsView,
    UpdateSettingsRequest,
    UserFilter,
    build_admin_ledger_entry,
    build_admin_user_row,
    build_audit_log_entry,
    build_flagged_content_view,
    build_pending_coin_design,
    build_pending_frame,
    build_report_view,
    build_room_reference,
    build_settings_view,
)
from apps.coins import services as coin_services
from apps.common import rate_limits
from apps.common.pagination import Page, PageParams, paginate
from apps.common.schemas import OkResponse
from apps.cosmetics.schemas import SeenDesignRequest
from apps.frames import services as frame_services
from apps.moderation import services as moderation_services
from apps.piggybank import services as piggybank_services
from apps.predictions.models import Pick
from apps.predictions.services import is_new_account
from apps.rooms.models import Room, RoomMembership
from apps.sitesettings.models import SINGLETON_ID, SystemSettings
from apps.sitesettings.services import get_system_settings

router = Router(tags=["admin"], auth=oinkcast_admin_auth)

RECENT_ROWS_ON_USER_PAGE = 20
SEARCH_MAX_LENGTH = 100
QueueStatus = Literal["open", "reviewed", "dismissed"]


def count_admin_write(request: HttpRequest) -> None:
    rate_limits.check_rate_limit("admin_write", request.user.pk, rate_limits.ADMIN_WRITE)


def require_recent_login(request: HttpRequest) -> None:
    """Re-enter the password or a 2FA code before dangerous actions."""
    if not has_recent_login(request):
        raise ReauthenticationRequiredError()


def user_detail_response(user_id: int) -> dict[str, Any]:
    """Everything the admin user page shows."""
    user = admin_services.get_user_or_404(user_id)
    piggy_bank = piggybank_services.get_piggy_bank(user)
    frame = frame_services.frame_of(user)
    owned_rooms = Room.objects.filter(
        memberships__user=user, memberships__role=RoomMembership.Role.OWNER
    ).order_by("-created_at")
    recent_ledger = piggybank_services.ledger_history(user).select_related("admin")[:RECENT_ROWS_ON_USER_PAGE]
    recent_admin_actions = admin_services.audit_log_entries(
        admin_id=None, action=None, user_id=user.pk, from_date=None, to_date=None
    )[:RECENT_ROWS_ON_USER_PAGE]

    return {
        **build_admin_user_row(user),
        "avatar_url": user.avatar_url,
        "frame_id": frame.pk if frame is not None else None,
        "frame": frame_services.visible_frame(user),
        "email_verified": EmailAddress.objects.filter(user=user, verified=True).exists(),
        "login_providers": login_providers(user),
        "has_two_factor": has_two_factor(user),
        "banned_reason": user.banned_reason,
        "deleted_at": user.deleted_at,
        "last_gift_at": piggy_bank.last_gift_at,
        "is_new_account": is_new_account(user, get_system_settings()),
        "owned_rooms": [build_room_reference(room) for room in owned_rooms],
        "room_count": RoomMembership.objects.filter(user=user, room__deleted_at__isnull=True).count(),
        "pick_count": Pick.objects.filter(user=user).count(),
        "recent_ledger": [build_admin_ledger_entry(entry) for entry in recent_ledger],
        "recent_admin_actions": [build_audit_log_entry(entry) for entry in recent_admin_actions],
    }


# --- Metrics ----------------------------------------------------------------


@router.get("/admin/metrics/overview", response=MetricsOverview)
def get_metrics_overview(request: HttpRequest) -> dict[str, Any]:
    """Metric cards (cached for 5 minutes)."""
    return metrics_overview()


# --- Users ------------------------------------------------------------------


@router.get("/admin/users", response=Page[AdminUserRow])
def list_users(
    request: HttpRequest,
    page_params: Query[PageParams],
    search: str = Query("", max_length=SEARCH_MAX_LENGTH),
    user_filter: UserFilter | None = Query(None, alias="filter"),
) -> dict[str, Any]:
    """Search users by username, email or id. Filters: banned, unverified, new, deleted."""
    users = admin_services.search_users(search=search, user_filter=user_filter)
    page = paginate(users, page_params)
    return {"items": [build_admin_user_row(user) for user in page.items], **page.info()}


@router.get("/admin/users/{int:user_id}", response=AdminUserDetail)
def get_user(request: HttpRequest, user_id: int) -> dict[str, Any]:
    """User details, recent coin history and admin actions."""
    return user_detail_response(user_id)


@router.post("/admin/users/{int:user_id}/ban", response=AdminUserDetail)
def ban_user(request: HttpRequest, user_id: int, payload: ReasonRequest) -> dict[str, Any]:
    """Ban with a reason. Ends their sessions and WebSockets right away."""
    count_admin_write(request)
    admin_services.ban_user(admin=request.user, user_id=user_id, reason=payload.reason)
    return user_detail_response(user_id)


@router.post("/admin/users/{int:user_id}/unban", response=AdminUserDetail)
def unban_user(request: HttpRequest, user_id: int, payload: ReasonRequest) -> dict[str, Any]:
    count_admin_write(request)
    admin_services.unban_user(admin=request.user, user_id=user_id, reason=payload.reason)
    return user_detail_response(user_id)


@router.post("/admin/users/{int:user_id}/adjust-coins", response=AdjustCoinsResponse)
def adjust_coins(request: HttpRequest, user_id: int, payload: AdjustCoinsRequest) -> dict[str, Any]:
    """Add or remove coins to fix a mistake (reason required, never prizes)."""
    count_admin_write(request)
    return admin_services.adjust_coins(
        admin=request.user, user_id=user_id, amount=payload.amount, reason=payload.reason
    )


@router.post("/admin/users/{int:user_id}/resend-verification", response=OkResponse)
def resend_verification(request: HttpRequest, user_id: int) -> dict[str, Any]:
    count_admin_write(request)
    admin_services.resend_verification_email(admin=request.user, user_id=user_id, request=request)
    return {"ok": True}


@router.post("/admin/users/{int:user_id}/send-password-reset", response=OkResponse)
def send_password_reset(request: HttpRequest, user_id: int) -> dict[str, Any]:
    count_admin_write(request)
    admin_services.send_password_reset_email(admin=request.user, user_id=user_id, request=request)
    return {"ok": True}


@router.post("/admin/users/{int:user_id}/reset-username", response=AdminUserDetail)
def reset_username(request: HttpRequest, user_id: int, payload: ReasonRequest) -> dict[str, Any]:
    """Replace an offensive username with a placeholder. They can pick a new one right away."""
    count_admin_write(request)
    admin_services.reset_username(admin=request.user, user_id=user_id, reason=payload.reason)
    return user_detail_response(user_id)


@router.post("/admin/users/{int:user_id}/delete", response=OkResponse)
def delete_user(request: HttpRequest, user_id: int, payload: ReasonRequest) -> dict[str, Any]:
    """Delete an account (reason required, personal data removed)."""
    require_recent_login(request)
    count_admin_write(request)
    admin_services.delete_user(admin=request.user, user_id=user_id, reason=payload.reason)
    return {"ok": True}


# --- Reports, pixel designs and flagged content -----------------------------


@router.get("/admin/reports", response=Page[ReportView])
def list_reports(
    request: HttpRequest, page_params: Query[PageParams], status: QueueStatus | None = "open"
) -> dict[str, Any]:
    reports = moderation_services.reports_for_review(status)
    page = paginate(reports, page_params)
    return {"items": [build_report_view(report) for report in page.items], **page.info()}


@router.post("/admin/reports/{int:report_id}/resolve", response=OkResponse)
def resolve_report(request: HttpRequest, report_id: int, payload: ResolveRequest) -> dict[str, Any]:
    """Mark a report reviewed or dismissed."""
    count_admin_write(request)
    admin_services.resolve_report(admin=request.user, report_id=report_id, new_status=payload.status)
    return {"ok": True}


@router.get("/admin/coin-designs/pending", response=Page[PendingCoinDesignView])
def list_pending_coin_designs(request: HttpRequest, page_params: Query[PageParams]) -> dict[str, Any]:
    """Coin designs waiting for review, oldest first."""
    page = paginate(coin_services.coin_designs_waiting_for_review(), page_params)
    return {"items": [build_pending_coin_design(coin_design) for coin_design in page.items], **page.info()}


@router.post("/admin/coin-designs/{int:coin_design_id}/approve", response=OkResponse)
def approve_coin_design(
    request: HttpRequest, coin_design_id: int, payload: SeenDesignRequest
) -> dict[str, Any]:
    """Approve the design the admin saw: the room shows it."""
    count_admin_write(request)
    admin_services.review_coin_design(
        admin=request.user, coin_design_id=coin_design_id, seen_pixels=payload.pixels, approve=True
    )
    return {"ok": True}


@router.post("/admin/coin-designs/{int:coin_design_id}/reject", response=OkResponse)
def reject_coin_design(
    request: HttpRequest, coin_design_id: int, payload: SeenDesignRequest
) -> dict[str, Any]:
    """Reject the design the admin saw: it leaves the room, and the next ones wait for an admin."""
    count_admin_write(request)
    admin_services.review_coin_design(
        admin=request.user, coin_design_id=coin_design_id, seen_pixels=payload.pixels, approve=False
    )
    return {"ok": True}


@router.get("/admin/frames/pending", response=Page[PendingFrameView])
def list_pending_frames(request: HttpRequest, page_params: Query[PageParams]) -> dict[str, Any]:
    """Profile frames waiting for review, oldest first."""
    page = paginate(frame_services.frames_waiting_for_review(), page_params)
    return {"items": [build_pending_frame(frame) for frame in page.items], **page.info()}


@router.post("/admin/frames/{int:frame_id}/approve", response=OkResponse)
def approve_frame(request: HttpRequest, frame_id: int, payload: SeenDesignRequest) -> dict[str, Any]:
    """Approve the frame the admin saw: everyone sees it."""
    count_admin_write(request)
    admin_services.review_frame(
        admin=request.user, frame_id=frame_id, seen_pixels=payload.pixels, approve=True
    )
    return {"ok": True}


@router.post("/admin/frames/{int:frame_id}/reject", response=OkResponse)
def reject_frame(request: HttpRequest, frame_id: int, payload: SeenDesignRequest) -> dict[str, Any]:
    """Reject the frame the admin saw: it goes away, and the player's next ones wait for an admin."""
    count_admin_write(request)
    admin_services.review_frame(
        admin=request.user, frame_id=frame_id, seen_pixels=payload.pixels, approve=False
    )
    return {"ok": True}


@router.get("/admin/flagged-content", response=Page[FlaggedContentView])
def list_flagged_content(
    request: HttpRequest, page_params: Query[PageParams], status: QueueStatus | None = "open"
) -> dict[str, Any]:
    """Text saved while the AI was unavailable."""
    page = paginate(moderation_services.flagged_content_for_review(status), page_params)
    return {"items": [build_flagged_content_view(item) for item in page.items], **page.info()}


@router.post("/admin/flagged-content/{int:item_id}/resolve", response=OkResponse)
def resolve_flagged_content(request: HttpRequest, item_id: int, payload: ResolveRequest) -> dict[str, Any]:
    count_admin_write(request)
    admin_services.resolve_flagged_content(admin=request.user, item_id=item_id, new_status=payload.status)
    return {"ok": True}


# --- Rooms and predictions --------------------------------------------------


@router.post("/admin/rooms/{int:room_id}/delete", response=OkResponse)
def delete_room(request: HttpRequest, room_id: int, payload: ReasonRequest) -> dict[str, Any]:
    """Delete a room (reason required). Open predictions are cancelled and refunded."""
    count_admin_write(request)
    admin_services.delete_room(admin=request.user, room_id=room_id, reason=payload.reason)
    return {"ok": True}


@router.post("/admin/predictions/{int:prediction_id}/cancel", response=OkResponse)
def cancel_prediction(request: HttpRequest, prediction_id: int, payload: ReasonRequest) -> dict[str, Any]:
    """Cancel and refund (reason required)."""
    count_admin_write(request)
    admin_services.cancel_prediction(admin=request.user, prediction_id=prediction_id, reason=payload.reason)
    return {"ok": True}


@router.post("/admin/predictions/{int:prediction_id}/remove", response=OkResponse)
def remove_prediction(request: HttpRequest, prediction_id: int, payload: ReasonRequest) -> dict[str, Any]:
    """Remove (reason required): cancel and refund if open, then hide it everywhere."""
    count_admin_write(request)
    admin_services.remove_prediction(admin=request.user, prediction_id=prediction_id, reason=payload.reason)
    return {"ok": True}


# --- Settings ---------------------------------------------------------------


@router.get("/admin/settings", response=SettingsView)
def get_settings(request: HttpRequest) -> dict[str, Any]:
    """Current system settings. Every admin can see them; only the Super Admin changes them."""
    return build_settings_view(get_system_settings())


@router.patch("/admin/settings", response=SettingsChangeResponse)
def update_settings(request: HttpRequest, payload: UpdateSettingsRequest) -> dict[str, Any]:
    """Change system settings (Super Admin). Old and new values go to the audit log."""
    super_admin = require_super_admin(request)
    require_recent_login(request)
    count_admin_write(request)
    changes = payload.model_dump(exclude_unset=True)
    changed_values = admin_services.change_system_settings(super_admin=super_admin, changes=changes)
    # Read the saved row, not the cached copy.
    system_settings = SystemSettings.objects.select_related("updated_by").get(pk=SINGLETON_ID)
    return {**build_settings_view(system_settings), "changed": changed_values}


# --- Audit log --------------------------------------------------------------


@router.get("/admin/audit-log", response=Page[AuditLogEntryView])
def list_audit_log(
    request: HttpRequest, page_params: Query[PageParams], filters: Query[AuditLogFilters]
) -> dict[str, Any]:
    """Admin action history, newest first."""
    entries = admin_services.audit_log_entries(
        admin_id=filters.admin,
        action=filters.action,
        user_id=filters.user,
        from_date=filters.from_date,
        to_date=filters.to_date,
    )
    page = paginate(entries, page_params)
    return {"items": [build_audit_log_entry(entry) for entry in page.items], **page.info()}


@router.get("/admin/audit-log/actions", response=list[str])
def list_audit_actions(request: HttpRequest) -> list[str]:
    """Every action name, for the audit log filter."""
    return [choice.value for choice in AdminAuditLog.Action]


# --- Admins (Super Admin only) ----------------------------------------------


def build_admin_view(user: User) -> dict[str, Any]:
    return {
        "id": user.pk,
        "username": user.username,
        "email": user.email,
        "is_super_admin": user.is_superuser,
        "has_two_factor": has_two_factor(user),
    }


@router.get("/admin/admins", response=Page[AdminView])
def list_admins(request: HttpRequest, page_params: Query[PageParams]) -> dict[str, Any]:
    require_super_admin(request)
    page = paginate(admin_services.list_admins(), page_params)
    return {"items": [build_admin_view(user) for user in page.items], **page.info()}


@router.post("/admin/admins/{int:user_id}", response=AdminView)
def add_admin(request: HttpRequest, user_id: int) -> dict[str, Any]:
    """Make someone an Oinkcast Admin (Super Admin)."""
    super_admin = require_super_admin(request)
    require_recent_login(request)
    count_admin_write(request)
    return build_admin_view(admin_services.add_admin(super_admin=super_admin, user_id=user_id))


@router.delete("/admin/admins/{int:user_id}", response=AdminView)
def remove_admin(request: HttpRequest, user_id: int) -> dict[str, Any]:
    """Remove an admin (Super Admin)."""
    super_admin = require_super_admin(request)
    require_recent_login(request)
    count_admin_write(request)
    return build_admin_view(admin_services.remove_admin(super_admin=super_admin, user_id=user_id))
