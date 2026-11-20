from django.contrib import admin

from apps.common.admin_helpers import ReadOnlyModelAdmin
from apps.piggybank.models import CoinLedger, PiggyBank


@admin.register(PiggyBank)
class PiggyBankAdmin(ReadOnlyModelAdmin):
    """Balances change only through logged admin adjustments in the dashboard."""

    list_display = ("user", "balance", "last_gift_at", "updated_at")
    search_fields = ("user__username",)
    list_select_related = ("user",)


@admin.register(CoinLedger)
class CoinLedgerAdmin(ReadOnlyModelAdmin):
    """Append-only: no edit or delete."""

    list_display = ("id", "user", "amount", "reason", "balance_after", "prediction", "admin", "created_at")
    list_filter = ("reason",)
    search_fields = ("user__username",)
    list_select_related = ("user", "admin", "prediction")
    ordering = ("-created_at",)
