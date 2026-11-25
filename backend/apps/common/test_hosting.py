"""
Tests for what only matters on the real host: two domains, a proxy in front, a small Redis and
a small server (HOSTING.md). On a laptop none of this shows up.
"""

from typing import Any

import pytest
from allauth.account.adapter import get_adapter
from django.contrib.auth.hashers import check_password, identify_hasher, make_password
from django.core.cache.backends.redis import RedisCache
from django.test import Client, RequestFactory

from apps.accounts.models import User
from apps.common.checks import check_hosting_settings

FRONTEND_URL = "http://localhost:5173"
REDIS_URL = "redis://redis.example.com:6379/0"
REAL_IP = "203.0.113.7"
MADE_UP_IP = "198.51.100.1"

ARGON2_FIRST = [
    "apps.accounts.hashers.OinkcastArgon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]


@pytest.fixture
def production_settings(settings: Any) -> Any:
    """Every setting the deploy check looks at, filled in like on the real host."""
    settings.DATABASE_URL = "postgres://user:password@db.example.com/oinkcast"
    settings.REDIS_URL = REDIS_URL
    settings.FRONTEND_URL = "https://oinkcast.com"
    settings.COOKIE_DOMAIN = ".oinkcast.com"
    settings.ALLOWED_HOSTS = ["api.oinkcast.com", "oinkcast-api.onrender.com"]
    settings.ALLAUTH_TRUSTED_CLIENT_IP_HEADER = "CF-Connecting-IP"
    return settings


def error_ids() -> list[str]:
    return [error.id for error in check_hosting_settings(None)]


# --- The deploy check --------------------------------------------------------


def test_deploy_check_passes_with_every_production_setting(production_settings: Any) -> None:
    assert error_ids() == []


@pytest.mark.parametrize(
    ("setting_name", "laptop_value", "expected_error_id"),
    [
        ("DATABASE_URL", "", "oinkcast.E001"),
        ("REDIS_URL", "", "oinkcast.E002"),
        ("FRONTEND_URL", "http://oinkcast.com", "oinkcast.E003"),
        ("COOKIE_DOMAIN", "", "oinkcast.E004"),
        ("ALLAUTH_TRUSTED_CLIENT_IP_HEADER", None, "oinkcast.E005"),
    ],
)
def test_deploy_check_stops_the_build_when_a_setting_is_missing(
    production_settings: Any, setting_name: str, laptop_value: str | None, expected_error_id: str
) -> None:
    setattr(production_settings, setting_name, laptop_value)

    assert error_ids() == [expected_error_id]


@pytest.mark.parametrize("frontend_url", ["https://oinkcast.pages.dev", "https://notoinkcast.com"])
def test_deploy_check_refuses_a_frontend_outside_the_cookie_domain(
    production_settings: Any, frontend_url: str
) -> None:
    production_settings.FRONTEND_URL = frontend_url

    assert error_ids() == ["oinkcast.E004"]


def test_deploy_check_refuses_an_api_outside_the_cookie_domain(production_settings: Any) -> None:
    production_settings.ALLOWED_HOSTS = ["oinkcast-api.onrender.com"]

    assert error_ids() == ["oinkcast.E004"]


# --- Two domains: the frontend on one, the API on another ---------------------


def test_browser_may_send_the_password_reset_key_from_the_frontend() -> None:
    """The frontend is on another domain in production, so the browser asks before sending it."""
    response = Client().options(
        "/_allauth/browser/v1/auth/password/reset",
        headers={
            "origin": FRONTEND_URL,
            "access-control-request-method": "GET",
            "access-control-request-headers": "x-password-reset-key",
        },
    )

    allowed_headers = response.headers["Access-Control-Allow-Headers"].split(", ")
    assert "x-password-reset-key" in allowed_headers
    assert "x-csrftoken" in allowed_headers


# --- The proxy in front --------------------------------------------------------


def test_rate_limits_use_the_ip_address_the_host_reports(settings: Any) -> None:
    settings.ALLAUTH_TRUSTED_CLIENT_IP_HEADER = "CF-Connecting-IP"
    request = RequestFactory().post(
        "/_allauth/browser/v1/auth/login",
        headers={"cf-connecting-ip": REAL_IP, "x-forwarded-for": f"{MADE_UP_IP}, {REAL_IP}"},
        # Uvicorn takes this from X-Forwarded-For on the host, so a visitor can make it up.
        REMOTE_ADDR=MADE_UP_IP,
    )

    assert get_adapter().get_client_ip(request) == REAL_IP


# --- A small Redis -------------------------------------------------------------


def test_every_request_shares_one_set_of_redis_connections() -> None:
    """Django makes a new RedisCache for each request. Their connections must not add up."""
    params = {"OPTIONS": {"pool_class": "apps.common.redis_pool.SharedRedisPool", "max_connections": 15}}

    cache_of_first_request = RedisCache(REDIS_URL, params)
    cache_of_second_request = RedisCache(REDIS_URL, params)

    first_pool = cache_of_first_request._cache._get_connection_pool(write=True)
    second_pool = cache_of_second_request._cache._get_connection_pool(write=True)
    assert first_pool is second_pool
    assert first_pool.max_connections == 15


# --- A small server ------------------------------------------------------------


def test_new_passwords_use_the_light_argon2_settings(settings: Any) -> None:
    settings.PASSWORD_HASHERS = ARGON2_FIRST

    encoded_password = make_password("pink-piggy-password-42")

    assert encoded_password.startswith("argon2$argon2id$v=19$m=19456,t=2,p=1$")
    assert check_password("pink-piggy-password-42", encoded_password)
    assert not check_password("wrong-password", encoded_password)


def test_older_password_hash_still_logs_in_and_is_replaced(settings: Any, db: Any) -> None:
    settings.PASSWORD_HASHERS = ["django.contrib.auth.hashers.PBKDF2PasswordHasher"]
    user = User.objects.create_user(
        username="early_player", email="early@example.com", password="pink-piggy-password-42"
    )
    settings.PASSWORD_HASHERS = ARGON2_FIRST

    password_is_correct = user.check_password("pink-piggy-password-42")

    user.refresh_from_db()
    assert password_is_correct
    assert identify_hasher(user.password).algorithm == "argon2"


def test_production_hashes_passwords_with_argon2_first() -> None:
    """The test settings use a fast hasher, so read the real settings file's list."""
    from config import settings as real_settings

    assert real_settings.PASSWORD_HASHERS == ARGON2_FIRST
