"""Shared pieces for the Django Admin pages (Super Admin backup tool, BACKEND.md section 8)."""

from typing import Any

from django.contrib import admin
from django.http import HttpRequest


class ReadOnlyModelAdmin(admin.ModelAdmin):
    """
    A page for looking only. Coins, picks and logs must change through the
    services (with locks, ledger rows and audit rows), never by editing rows here.
    """

    def has_add_permission(self, request: HttpRequest, obj: Any = None) -> bool:
        return False

    def has_change_permission(self, request: HttpRequest, obj: Any = None) -> bool:
        return False

    def has_delete_permission(self, request: HttpRequest, obj: Any = None) -> bool:
        return False
