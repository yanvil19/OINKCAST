from django.apps import AppConfig


class AdminPanelConfig(AppConfig):
    """Oinkcast Admin: users, metrics, settings, audit log."""

    name = "apps.adminpanel"
    label = "adminpanel"
    verbose_name = "Oinkcast Admin"
