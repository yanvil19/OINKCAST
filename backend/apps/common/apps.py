from django.apps import AppConfig


class CommonConfig(AppConfig):
    """Shared helpers: errors, rate limits, time, pagination, API auth."""

    name = "apps.common"
    label = "common"

    def ready(self) -> None:
        # Importing it registers the production settings checks with Django.
        from apps.common import checks  # noqa: F401
