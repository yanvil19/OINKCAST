"""
Tests for what only matters on the real host: two domains, a proxy in front, a small Redis and
a small server (HOSTING.md). On a laptop none of this shows up.
"""

from django.core.cache.backends.redis import RedisCache

REDIS_URL = "redis://redis.example.com:6379/0"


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
