from django.contrib import admin, messages
from django.db.models import QuerySet
from django.http import HttpRequest

from apps.adminpanel import services as admin_services
from apps.coins.models import CoinDesign
from apps.common.admin_helpers import ReadOnlyModelAdmin
from apps.common.errors import OinkcastError


@admin.register(CoinDesign)
class CoinDesignAdmin(ReadOnlyModelAdmin):
    """
    Designs can only be rejected here. This list has no pictures, and approving a coin means
    seeing it first, so that happens in the dashboard.
    """

    list_display = ("id", "room", "status", "ai_flag_reason", "needs_admin_review", "updated_at")
    list_filter = ("status",)
    list_select_related = ("room",)
    ordering = ("-updated_at",)
    actions = ("reject",)

    @admin.action(description="Reject the newest design (logged as an admin action)")
    def reject(self, request: HttpRequest, coin_designs: QuerySet[CoinDesign]) -> None:
        for coin_design in coin_designs:
            try:
                admin_services.review_coin_design(
                    admin=request.user,
                    coin_design_id=coin_design.pk,
                    seen_pixels=coin_design.pixels,
                    approve=False,
                )
            except OinkcastError as error:
                self.message_user(request, f"#{coin_design.pk}: {error.message}", messages.WARNING)
