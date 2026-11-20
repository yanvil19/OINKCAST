from django.contrib import admin

from apps.ai.models import AIUsage
from apps.common.admin_helpers import ReadOnlyModelAdmin


@admin.register(AIUsage)
class AIUsageAdmin(ReadOnlyModelAdmin):
    list_display = ("date", "feature", "user", "count")
    list_filter = ("feature", "date")
    search_fields = ("user__username",)
    list_select_related = ("user",)
    ordering = ("-date",)
