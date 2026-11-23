from django.apps import AppConfig


class AIConfig(AppConfig):
    """AI coin checker, text moderation and prediction helper."""

    name = "apps.ai"
    label = "ai"
    verbose_name = "AI"

    def ready(self) -> None:
        from apps.ai.model_list import get_model_list

        # Read AI_MODELS once at startup, so a typo stops the server instead of the AI failing later.
        get_model_list()
