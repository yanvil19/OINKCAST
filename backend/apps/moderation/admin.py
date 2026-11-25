from django.contrib import admin

from apps.common.admin_helpers import ReadOnlyModelAdmin
from apps.moderation.models import FlaggedContent, Report


@admin.register(Report)
class ReportAdmin(ReadOnlyModelAdmin):
    """Reports are resolved in the dashboard, which writes the audit log."""

    list_display = (
        "id",
        "target",
        "room",
        "reported_user",
        "reporter",
        "reason",
        "status",
        "created_at",
        "reviewed_by",
    )
    list_filter = ("status", "target", "reason")
    list_select_related = ("room", "reported_user", "reporter", "reviewed_by")
    ordering = ("-created_at",)


@admin.register(FlaggedContent)
class FlaggedContentAdmin(ReadOnlyModelAdmin):
    list_display = ("id", "kind", "author", "text", "status", "created_at")
    list_filter = ("status", "kind")
    list_select_related = ("author",)
    ordering = ("-created_at",)
