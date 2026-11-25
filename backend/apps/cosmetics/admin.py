from django.contrib import admin

from apps.cosmetics.models import DesignTemplate


@admin.register(DesignTemplate)
class DesignTemplateAdmin(admin.ModelAdmin):
    list_display = ("id", "name", "size")
