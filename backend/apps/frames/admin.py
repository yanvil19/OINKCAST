from django.contrib import admin, messages
from django.db.models import QuerySet
from django.http import HttpRequest

from apps.adminpanel import services as admin_services
from apps.common.admin_helpers import ReadOnlyModelAdmin
from apps.common.errors import OinkcastError
from apps.frames.models import ProfileFrame


@admin.register(ProfileFrame)
class ProfileFrameAdmin(ReadOnlyModelAdmin):
    """
    Frames can only be rejected here. This list has no pictures, and approving a frame means
    seeing it first, so that happens in the dashboard.
    """

    list_display = ("id", "user", "status", "ai_flag_reason", "needs_admin_review", "updated_at")
    list_filter = ("status",)
    list_select_related = ("user",)
    ordering = ("-updated_at",)
    actions = ("reject",)

    @admin.action(description="Reject the newest design (logged as an admin action)")
    def reject(self, request: HttpRequest, frames: QuerySet[ProfileFrame]) -> None:
        for frame in frames:
            try:
                admin_services.review_frame(
                    admin=request.user, frame_id=frame.pk, seen_pixels=frame.pixels, approve=False
                )
            except OinkcastError as error:
                self.message_user(request, f"#{frame.pk}: {error.message}", messages.WARNING)
