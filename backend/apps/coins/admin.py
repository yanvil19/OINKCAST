from django.contrib import admin, messages
from django.db.models import QuerySet
from django.http import HttpRequest

from apps.adminpanel import services as admin_services
from apps.coins.models import CoinDesign, CoinTemplate
from apps.common.admin_helpers import ReadOnlyModelAdmin
from apps.common.errors import OinkcastError


@admin.register(CoinDesign)
class CoinDesignAdmin(ReadOnlyModelAdmin):
    list_display = ("id", "room", "status", "ai_flag_reason", "updated_at")
    list_filter = ("status",)
    list_select_related = ("room",)
    ordering = ("-updated_at",)
    actions = ("approve", "reject")

    @admin.action(description="Approve (logged as an admin action)")
    def approve(self, request: HttpRequest, coin_designs: QuerySet[CoinDesign]) -> None:
        self.review(request, coin_designs, approve=True)

    @admin.action(description="Reject and show the default coin (logged as an admin action)")
    def reject(self, request: HttpRequest, coin_designs: QuerySet[CoinDesign]) -> None:
        self.review(request, coin_designs, approve=False)

    def review(self, request: HttpRequest, coin_designs: QuerySet[CoinDesign], *, approve: bool) -> None:
        for coin_design in coin_designs:
            try:
                admin_services.review_coin_design(
                    admin=request.user, coin_design_id=coin_design.pk, approve=approve
                )
            except OinkcastError as error:
                self.message_user(request, f"#{coin_design.pk}: {error.message}", messages.WARNING)


@admin.register(CoinTemplate)
class CoinTemplateAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "size")
