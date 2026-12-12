"""
ASGI entry point for Uvicorn: normal HTTP requests plus WebSockets.

Run with: uvicorn config.asgi:application --reload
"""

import os

from django.core.asgi import get_asgi_application

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

# Load Django before importing anything that uses models.
django_http_application = get_asgi_application()

from channels.auth import AuthMiddlewareStack  # noqa: E402
from channels.routing import ProtocolTypeRouter, URLRouter  # noqa: E402
from channels.security.websocket import OriginValidator  # noqa: E402
from django.conf import settings  # noqa: E402

from apps.minigames.pig_fart.runner import pig_fart_lifespan  # noqa: E402
from apps.realtime.routing import websocket_urlpatterns  # noqa: E402

# OriginValidator with FRONTEND_URL, not AllowedHostsOriginValidator: that one
# compares the browser's origin (oinkcast.com) with ALLOWED_HOSTS (api.oinkcast.com)
# and would reject every real connection (BACKEND.md section 6).
websocket_application = OriginValidator(
    AuthMiddlewareStack(URLRouter(websocket_urlpatterns)),
    [settings.FRONTEND_URL],
)

application = ProtocolTypeRouter(
    {
        "http": django_http_application,
        "websocket": websocket_application,
        "lifespan": pig_fart_lifespan,
    }
)
