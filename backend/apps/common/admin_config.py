from django.contrib.admin.apps import AdminConfig


class OinkcastAdminConfig(AdminConfig):
    """Django Admin, using Oinkcast's admin site (Super Admin with a 2FA login only)."""

    default_site = "apps.common.admin_site.OinkcastAdminSite"
