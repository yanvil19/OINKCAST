"""
One set of Redis connections for the whole server process.

Django's RedisCache keeps its connection pool per request when it runs under ASGI, so every
request opens new connections and leaves them behind (Django ticket 35651). The free Redis plan
only allows 50, so after a short burst of visitors every request that needs the cache would fail.
"""

import threading
from typing import Any, Self

from redis import BlockingConnectionPool


class SharedRedisPool(BlockingConnectionPool):
    """
    The cache's `pool_class` (config/settings.py): whoever asks for the same Redis URL gets the
    same pool. When every connection is busy, a request waits for one instead of opening another.
    """

    _pools_by_url: dict[str, SharedRedisPool] = {}
    # Two threads asking at the same moment must not make two pools.
    _pools_lock = threading.Lock()

    @classmethod
    def from_url(cls, url: str, **options: Any) -> Self:
        with cls._pools_lock:
            if url not in cls._pools_by_url:
                cls._pools_by_url[url] = super().from_url(url, **options)
            return cls._pools_by_url[url]
