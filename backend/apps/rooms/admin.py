from typing import Any

from django.contrib import admin
from django.http import HttpRequest

from apps.common.admin_helpers import ReadOnlyModelAdmin
from apps.rooms.models import Room, RoomMembership


class RoomMembershipInline(admin.TabularInline):
    model = RoomMembership
    fields = ("user", "role", "joined_at")
    readonly_fields = ("user", "role", "joined_at")
    extra = 0
    can_delete = False

    def has_add_permission(self, request: HttpRequest, obj: Any = None) -> bool:
        return False


@admin.register(Room)
class RoomAdmin(ReadOnlyModelAdmin):
    """Rooms and members, for checks. Deleting a room is done in the dashboard (with refunds)."""

    list_display = (
        "id",
        "name",
        "visibility",
        "member_count",
        "member_limit",
        "tier",
        "created_at",
        "deleted_at",
    )
    list_filter = ("visibility", "tier")
    search_fields = ("name", "invite_code")
    ordering = ("-created_at",)
    inlines = (RoomMembershipInline,)
