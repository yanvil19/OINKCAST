from typing import Any

from django.contrib import admin, messages
from django.db.models import QuerySet
from django.http import HttpRequest

from apps.adminpanel import services as admin_services
from apps.common.admin_helpers import ReadOnlyModelAdmin
from apps.common.errors import OinkcastError
from apps.predictions.models import Answer, Pick, Prediction

DJANGO_ADMIN_CANCEL_REASON = "Cancelled from Django Admin"


class AnswerInline(admin.TabularInline):
    model = Answer
    fields = ("order", "text", "total_coins", "picker_count")
    readonly_fields = ("order", "text", "total_coins", "picker_count")
    extra = 0
    can_delete = False

    def has_add_permission(self, request: HttpRequest, obj: Any = None) -> bool:
        return False


@admin.register(Prediction)
class PredictionAdmin(ReadOnlyModelAdmin):
    list_display = (
        "id",
        "question",
        "room",
        "status",
        "locks_at",
        "cancel_reason",
        "removed_at",
        "created_at",
    )
    list_filter = ("status", "cancel_reason")
    search_fields = ("question",)
    list_select_related = ("room",)
    ordering = ("-created_at",)
    inlines = (AnswerInline,)
    actions = ("cancel_and_refund",)

    @admin.action(description="Cancel and refund (logged as an admin action)")
    def cancel_and_refund(self, request: HttpRequest, predictions: QuerySet[Prediction]) -> None:
        """Uses the same service as the dashboard: refunds, live update and audit log."""
        for prediction in predictions.filter(status=Prediction.Status.OPEN):
            try:
                admin_services.cancel_prediction(
                    admin=request.user, prediction_id=prediction.pk, reason=DJANGO_ADMIN_CANCEL_REASON
                )
            except OinkcastError as error:
                self.message_user(request, f"#{prediction.pk}: {error.message}", messages.WARNING)


@admin.register(Pick)
class PickAdmin(ReadOnlyModelAdmin):
    list_display = ("id", "prediction", "user", "answer", "amount", "reward", "created_at")
    search_fields = ("user__username",)
    list_select_related = ("prediction", "user", "answer")
    ordering = ("-created_at",)
