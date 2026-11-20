from django.apps import AppConfig


class CommonConfig(AppConfig):
    """Shared helpers: errors, rate limits, time, pagination, API auth."""

    name = "apps.common"
    label = "common"
