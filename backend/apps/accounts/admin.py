from django.contrib import admin
from django.db.models import QuerySet
from django.http import HttpRequest

from apps.accounts.models import EmailLog, User
from apps.common.admin_helpers import ReadOnlyModelAdmin


@admin.register(User)
class UserAdmin(ReadOnlyModelAdmin):
    """
    Users and balances, read-only. Bans, coin fixes and deletions go through the
    Oinkcast Admin dashboard so they are logged.
    """

    list_display = (
        "id",
        "username",
        "email",
        "balance",
        "is_banned",
        "is_staff",
        "is_superuser",
        "date_joined",
        "deleted_at",
    )
    list_filter = ("is_banned", "is_staff", "is_superuser", "is_active")
    search_fields = ("username", "email")
    ordering = ("-date_joined",)
    exclude = ("password",)

    @admin.display(description="Balance")
    def balance(self, user: User) -> int:
        return user.piggy_bank.balance

    def get_queryset(self, request: HttpRequest) -> QuerySet[User]:
        return super().get_queryset(request).select_related("piggy_bank")


@admin.register(EmailLog)
class EmailLogAdmin(ReadOnlyModelAdmin):
    list_display = ("id", "email_type", "status", "user", "created_at")
    list_filter = ("email_type", "status")
    ordering = ("-created_at",)
