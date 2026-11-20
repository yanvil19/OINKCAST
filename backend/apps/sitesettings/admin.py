from django.contrib import admin
from django.http import HttpRequest

from apps.sitesettings.models import SystemSettings


@admin.register(SystemSettings)
class SystemSettingsAdmin(admin.ModelAdmin):
    """
    Read-only here: settings are changed in the Oinkcast Admin dashboard,
    which validates the values and writes the audit log.
    """

    list_display = ("__str__", "updated_by", "updated_at")

    def has_add_permission(self, request: HttpRequest) -> bool:
        return False

    def has_change_permission(self, request: HttpRequest, obj: SystemSettings | None = None) -> bool:
        return False

    def has_delete_permission(self, request: HttpRequest, obj: SystemSettings | None = None) -> bool:
        return False
