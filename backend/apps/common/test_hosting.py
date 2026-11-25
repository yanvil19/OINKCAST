"""
Tests for what only matters on the real host: two domains, a proxy in front, a small Redis and
a small server (HOSTING.md). On a laptop none of this shows up.
"""

from typing import Any

from allauth.account.adapter import get_adapter
from django.core.cache.backends.redis import RedisCache
from django.test import Client, RequestFactory

FRONTEND_URL = "http://localhost:5173"
REDIS_URL = "redis://redis.example.com:6379/0"
REAL_IP = "203.0.113.7"
MADE_UP_IP = "198.51.100.1"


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
