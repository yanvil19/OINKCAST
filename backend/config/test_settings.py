"""
Settings for the test suite (pytest uses this module, see pyproject.toml).

Tests never use the developer's real services: no AI key, no Brevo, no Redis.
Set TEST_DATABASE_URL to a PostgreSQL database to also run the tests for two
requests at once (they are skipped on SQLite, which ignores row locks).
"""

import os

# Settings read these while importing, so they must be set first.
os.environ["DEBUG"] = "False"
os.environ.setdefault("SECRET_KEY", "test-only-secret-key")
os.environ["DATABASE_URL"] = ""
os.environ["REDIS_URL"] = ""
os.environ["BREVO_API_KEY"] = ""
os.environ["AI_API_KEY"] = ""
os.environ["FRONTEND_URL"] = "http://localhost:5173"
os.environ["DJANGO_ADMIN_PATH"] = "backstage-test"
# Fixed values, so a developer's backend/.env can't change what the tests expect.
os.environ["COOKIE_DOMAIN"] = ""
os.environ["CLIENT_IP_HEADER"] = ""
os.environ["RENDER_EXTERNAL_HOSTNAME"] = ""
os.environ["BREVO_DAILY_LIMIT"] = "300"
os.environ["SUPPORT_EMAIL"] = "support@oinkcast.com"
# Two small models, so tests can check that a busy model hands over to the next one.
os.environ["AI_MODELS"] = "test-model-a rpm=2 tpm=1000 rpd=3, gemini-2.5-test-model-b rpm=5 tpm=1000 rpd=10"

import dj_database_url

from config.settings import *

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", "")
if TEST_DATABASE_URL:
    DATABASES = {"default": dj_database_url.parse(TEST_DATABASE_URL, conn_max_age=0)}

MAILERS = {"default": {"BACKEND": "django.core.mail.backends.locmem.EmailBackend"}}
# Tests don't run collectstatic, so don't look for the staticfiles folder at startup.
WHITENOISE_AUTOREFRESH = True
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}
SECURE_SSL_REDIRECT = False
SESSION_COOKIE_SECURE = False
CSRF_COOKIE_SECURE = False

# Many tests sign up and log in from the same address. Our own rate limits stay on.
ACCOUNT_RATE_LIMITS = False

# Never call the real AI from tests (AI_API_KEY is empty). Tests that need AI
# answers replace apps.ai.client.ask_for_json with a fake.
SOCIALACCOUNT_PROVIDERS = {
    "google": {"APPS": [{"client_id": "test-google-id", "secret": "test-google-secret"}]},
    "discord": {"APPS": [{"client_id": "test-discord-id", "secret": "test-discord-secret"}]},
}
