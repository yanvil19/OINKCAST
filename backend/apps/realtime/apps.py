from django.apps import AppConfig


class RealtimeConfig(AppConfig):
    """WebSocket consumers and broadcast helpers. No database tables."""

    name = "apps.realtime"
    label = "realtime"
