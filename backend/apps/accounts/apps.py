from django.apps import AppConfig


class AccountsConfig(AppConfig):
    """Users, welcome step, usernames, account deletion, emails."""

    name = "apps.accounts"
    label = "accounts"

    def ready(self) -> None:
        # Shorter sessions for admins.
        from apps.accounts import signals  # noqa: F401
