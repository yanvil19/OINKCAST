"""
Checks that the production settings are complete (HOSTING.md section 4).

They run with `python manage.py check --deploy`, which is part of the build on the host. A
missing setting then stops the build, instead of starting a site that looks fine but, for
example, keeps everyone's coins in a file the host throws away.
"""

from typing import Any
from urllib.parse import urlsplit

from django.conf import settings
from django.core.checks import CheckMessage, Error, register

HOSTING_TAG = "hosting"


@register(HOSTING_TAG, deploy=True)
def check_hosting_settings(app_configs: Any, **kwargs: Any) -> list[CheckMessage]:
    """Every setting production needs that would otherwise fall back to a laptop default."""
    errors: list[CheckMessage] = []

    if not settings.DATABASE_URL:
        errors.append(
            Error(
                "DATABASE_URL is not set.",
                hint="Without it, accounts and coins go in a SQLite file that the host deletes on restart.",
                id="oinkcast.E001",
            )
        )

    if not settings.REDIS_URL:
        errors.append(
            Error(
                "REDIS_URL is not set.",
                hint="Rate limits and live updates need Redis. Use the Key Value's internal URL.",
                id="oinkcast.E002",
            )
        )

    if not settings.FRONTEND_URL.startswith("https://"):
        errors.append(
            Error(
                "FRONTEND_URL is not an https:// address.",
                hint="CORS, email links and live updates only work for this exact address.",
                id="oinkcast.E003",
            )
        )

    if not frontend_and_api_share_cookie_domain():
        errors.append(
            Error(
                "COOKIE_DOMAIN does not cover both FRONTEND_URL and ALLOWED_HOSTS.",
                hint="Use the domain the site and the API share, with a dot in front: .oinkcast.com",
                id="oinkcast.E004",
            )
        )

    if not settings.ALLAUTH_TRUSTED_CLIENT_IP_HEADER:
        errors.append(
            Error(
                "CLIENT_IP_HEADER is not set.",
                hint="Login and sign-up limits are per IP address. On Render, use CF-Connecting-IP.",
                id="oinkcast.E005",
            )
        )

    return errors


def frontend_and_api_share_cookie_domain() -> bool:
    """The frontend reads the CSRF cookie the API sets, so both must be on COOKIE_DOMAIN."""
    cookie_domain = settings.COOKIE_DOMAIN.lstrip(".")
    if not cookie_domain:
        return False

    frontend_host = urlsplit(settings.FRONTEND_URL).hostname or ""
    frontend_is_covered = is_on_domain(frontend_host, cookie_domain)
    api_is_covered = any(is_on_domain(host, cookie_domain) for host in settings.ALLOWED_HOSTS)
    return frontend_is_covered and api_is_covered


def is_on_domain(host: str, domain: str) -> bool:
    """True for the domain itself and its subdomains: `api.oinkcast.com` is on `oinkcast.com`."""
    return host == domain or host.endswith(f".{domain}")
