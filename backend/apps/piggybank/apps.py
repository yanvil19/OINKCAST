from django.apps import AppConfig


class PiggyBankConfig(AppConfig):
    """Balances, daily gift, coin ledger."""

    name = "apps.piggybank"
    label = "piggybank"

    def ready(self) -> None:
        # Give every new user a piggy bank when the account is created.
        from apps.piggybank import signals  # noqa: F401
