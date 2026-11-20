from django.contrib import admin

from apps.adminpanel.models import AdminAuditLog
from apps.common.admin_helpers import ReadOnlyModelAdmin


@admin.register(AdminAuditLog)
class AdminAuditLogAdmin(ReadOnlyModelAdmin):
    """Append-only: no edit or delete."""

    list_display = ("id", "action", "admin", "target_user", "target_room", "reason", "created_at")
    list_filter = ("action",)
    search_fields = ("admin__username", "target_user__username")
    list_select_related = ("admin", "target_user", "target_room")
    ordering = ("-created_at",)
