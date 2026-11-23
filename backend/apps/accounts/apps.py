from django.apps import AppConfig


class AccountsConfig(AppConfig):
    """Users, welcome step, usernames, account deletion, emails."""

    name = "apps.accounts"
    label = "accounts"

    def ready(self) -> None:
        # Shorter sessions for admins, and only the account ID kept from Google and Discord.
        from apps.accounts import signals  # noqa: F401
