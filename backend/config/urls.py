"""
URL routes.

- /api/        Oinkcast's own endpoints (Django Ninja, config/api.py)
- /_allauth/   login, sign-up, emails, 2FA (django-allauth headless)
- /accounts/   only the Google and Discord login callbacks (allauth, headless-only mode)
- DJANGO_ADMIN_PATH  Django Admin for the Super Admin (switched off when empty)
"""

from django.conf import settings
from django.contrib import admin
from django.urls import include, path

from config.api import api

urlpatterns = [
    path("api/", api.urls),
    path("_allauth/", include("allauth.headless.urls")),
    path("accounts/", include("allauth.urls")),
]

if settings.DJANGO_ADMIN_PATH:
    urlpatterns.append(path(f"{settings.DJANGO_ADMIN_PATH}/", admin.site.urls))
