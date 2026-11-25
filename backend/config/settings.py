"""
Django settings for Oinkcast.

Everything that changes between a laptop and production comes from environment
variables (see BACKEND.md section 9 and backend/.env.example). Locally you can
leave DATABASE_URL and REDIS_URL empty: Django then uses SQLite, an in-memory
cache and an in-memory channel layer.
"""

import os
from pathlib import Path

import dj_database_url
from corsheaders.defaults import default_headers
from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# Values already set in the real environment win over the .env file.
load_dotenv(BASE_DIR / ".env")


def env_bool(name: str, default: bool = False) -> bool:
    """Read a true/false environment variable ("1", "true", "yes" and "on" count as true)."""
    value = os.environ.get(name)
    if value is None or value == "":
        return default
    return value.strip().lower() in ("1", "true", "yes", "on")


def env_int(name: str, default: int) -> int:
    """Read a whole-number environment variable."""
    value = os.environ.get(name, "")
    if value.strip() == "":
        return default
    return int(value)


def env_list(name: str, default: str = "") -> list[str]:
    """Read a comma-separated environment variable as a list, skipping empty items."""
    raw_value = os.environ.get(name, default)
    return [item.strip() for item in raw_value.split(",") if item.strip()]


# --- Core -------------------------------------------------------------------

DEBUG = env_bool("DEBUG", default=False)

SECRET_KEY = os.environ.get("SECRET_KEY", "")
if not SECRET_KEY:
    if DEBUG:
        # Only for a laptop with DEBUG on. Production must set SECRET_KEY.
        SECRET_KEY = "dev-only-insecure-secret-key-never-use-in-production"
    else:
        raise ImproperlyConfigured("SECRET_KEY must be set when DEBUG is off.")

ALLOWED_HOSTS = env_list("ALLOWED_HOSTS", default="localhost,127.0.0.1")
# Render sets this to the service's own onrender.com address. Its health check asks for that
# address until our own domain is verified, and a refused health check stops the deploy.
RENDER_EXTERNAL_HOSTNAME = os.environ.get("RENDER_EXTERNAL_HOSTNAME", "")
if RENDER_EXTERNAL_HOSTNAME:
    ALLOWED_HOSTS.append(RENDER_EXTERNAL_HOSTNAME)

# The React app's address. Used for CORS, CSRF, links in emails and the only
# allowed WebSocket origin (BACKEND.md section 6).
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")

# The version of the Terms of Service and Community Rules. When it goes up,
# everyone accepts the new Terms on their next visit (BACKEND.md section 5).
TERMS_VERSION = "2026-11-25"

ROOT_URLCONF = "config.urls"
ASGI_APPLICATION = "config.asgi.application"
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

INSTALLED_APPS = [
    # Django Admin with Oinkcast's own site (no login form, Super Admin + 2FA only).
    "apps.common.admin_config.OinkcastAdminConfig",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Third-party
    "corsheaders",
    "channels",
    "ninja",
    "anymail",
    "allauth",
    "allauth.account",
    "allauth.socialaccount",
    "allauth.socialaccount.providers.google",
    "allauth.socialaccount.providers.discord",
    "allauth.mfa",
    "allauth.headless",
    # Oinkcast
    "apps.common",
    "apps.accounts",
    "apps.sitesettings",
    "apps.piggybank",
    "apps.rooms",
    "apps.predictions",
    "apps.minigames",
    "apps.cosmetics",
    "apps.coins",
    "apps.frames",
    "apps.moderation",
    "apps.ai",
    "apps.realtime",
    "apps.adminpanel",
    "apps.landing",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
    "allauth.account.middleware.AccountMiddleware",
    "apps.accounts.middleware.EmailLimitMiddleware",
    "apps.accounts.middleware.LastActiveMiddleware",
]

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

# Limit request body size (SECURITY.md section 8). Coin designs and forms are tiny.
DATA_UPLOAD_MAX_MEMORY_SIZE = 256 * 1024

# --- Database ---------------------------------------------------------------

DATABASE_URL = os.environ.get("DATABASE_URL", "")
if DATABASE_URL:
    # Neon: pooled connection string, no persistent connections (HOSTING.md section 6).
    DATABASES = {
        "default": dj_database_url.parse(
            DATABASE_URL,
            conn_max_age=0,
            ssl_require=not DEBUG,
        )
    }
    DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
else:
    # Quick local start. SQLite ignores select_for_update(), so the tests for two
    # requests at once only run against PostgreSQL (DATABASE.md section 14).
    DATABASES = {
        "default": {
            "ENGINE": "django.db.backends.sqlite3",
            "NAME": BASE_DIR / "db.sqlite3",
        }
    }

# --- Cache and Channels (Redis) ---------------------------------------------

REDIS_URL = os.environ.get("REDIS_URL", "")
# Render's free Key Value allows 50 connections. This leaves room for the channel layer, and for
# the old and the new server that both run for a moment during a deploy.
REDIS_CACHE_MAX_CONNECTIONS = 15
# How long a request waits for a free connection before it fails.
REDIS_CACHE_WAIT_SECONDS = 5
# The channel layer asks Redis to wait up to 5 seconds for the next live update. redis-py gives up
# on an answer after 5 seconds too, so every quiet connection would crash. Let it wait longer.
REDIS_CHANNEL_TIMEOUT_SECONDS = 15
if REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": REDIS_URL,
            "KEY_PREFIX": "cache",
            "OPTIONS": {
                "pool_class": "apps.common.redis_pool.SharedRedisPool",
                "max_connections": REDIS_CACHE_MAX_CONNECTIONS,
                "timeout": REDIS_CACHE_WAIT_SECONDS,
            },
        }
    }
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels_redis.core.RedisChannelLayer",
            "CONFIG": {
                "hosts": [{"address": REDIS_URL, "socket_timeout": REDIS_CHANNEL_TIMEOUT_SECONDS}],
            },
        }
    }
else:
    # Only works with one server process, which is fine on a laptop (BACKEND.md section 12).
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache"}}
    CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}

# --- Auth -------------------------------------------------------------------

AUTH_USER_MODEL = "accounts.User"

AUTHENTICATION_BACKENDS = [
    "django.contrib.auth.backends.ModelBackend",
    "allauth.account.auth_backends.AuthenticationBackend",
]

# The first one hashes every new password. The second one still checks older hashes, which are
# replaced the next time that player logs in (SECURITY.md section 2).
PASSWORD_HASHERS = [
    "apps.accounts.hashers.OinkcastArgon2PasswordHasher",
    "django.contrib.auth.hashers.PBKDF2PasswordHasher",
]

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {
        "NAME": "django.contrib.auth.password_validation.MinimumLengthValidator",
        "OPTIONS": {"min_length": 8},
    },
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Reset links work for 1 hour. allauth uses this Django setting (default 3 days).
PASSWORD_RESET_TIMEOUT = 3600

# --- allauth (headless) -----------------------------------------------------

ACCOUNT_ADAPTER = "apps.accounts.adapters.OinkcastAccountAdapter"
SOCIALACCOUNT_ADAPTER = "apps.accounts.adapters.OinkcastSocialAccountAdapter"

# Players log in with their email, never with their username.
ACCOUNT_LOGIN_METHODS = {"email"}
# Email sign-ups pick their username on the sign-up form (checked by the adapter's clean_username),
# and may share a country for the landing page's world map (SignupCountryForm).
ACCOUNT_SIGNUP_FIELDS = ["email*", "username*", "password1*"]
ACCOUNT_SIGNUP_FORM_CLASS = "apps.accounts.forms.SignupCountryForm"
ACCOUNT_EMAIL_VERIFICATION = "mandatory"
ACCOUNT_UNIQUE_EMAIL = True
ACCOUNT_CHANGE_EMAIL = True
ACCOUNT_EMAIL_NOTIFICATIONS = True
ACCOUNT_PREVENT_ENUMERATION = True
# Don't send "no account with this email" emails: they would burn the daily
# email limit and help nobody (BACKEND.md section 11).
ACCOUNT_EMAIL_UNKNOWN_ACCOUNTS = False
ACCOUNT_EMAIL_CONFIRMATION_EXPIRE_DAYS = 3
ACCOUNT_EMAIL_SUBJECT_PREFIX = "Oinkcast: "
ACCOUNT_REAUTHENTICATION_TIMEOUT = 300
# Confirm it's you (password, 2FA code, or an emailed code for Google/Discord-only
# accounts) before changing email, password or 2FA (SECURITY.md section 23).
ACCOUNT_REAUTHENTICATION_REQUIRED = True
# The header in which the host sends the visitor's real IP address, for the "/ip" limits below.
# Without it, anyone could get around them: Render keeps the X-Forwarded-For header a visitor
# sends, so a made-up address there would count as a new visitor (SECURITY.md section 7).
ALLAUTH_TRUSTED_CLIENT_IP_HEADER = os.environ.get("CLIENT_IP_HEADER", "") or None
ACCOUNT_RATE_LIMITS = {
    "login": "5/m/ip",
    "login_failed": "10/m/ip,5/5m/key",
    "signup": "5/m/ip",
    "reset_password": "5/m/ip,3/h/key",
    "reset_password_from_key": "5/m/ip",
    "change_password": "5/m/user",
    "manage_email": "5/m/user",
    "reauthenticate": "10/m/user",
}

HEADLESS_ONLY = True
HEADLESS_CLIENTS = ("browser",)
HEADLESS_FRONTEND_URLS = {
    "account_confirm_email": f"{FRONTEND_URL}/verify-email/{{key}}",
    "account_reset_password": f"{FRONTEND_URL}/forgot-password",
    "account_reset_password_from_key": f"{FRONTEND_URL}/reset-password/{{key}}",
    "account_signup": f"{FRONTEND_URL}/signup",
    "socialaccount_login_error": f"{FRONTEND_URL}/login",
}

# Two-factor login (authenticator app + recovery codes), required for admins.
MFA_SUPPORTED_TYPES = ["totp", "recovery_codes"]
MFA_TOTP_ISSUER = "Oinkcast"

# Google and Discord logins. A provider is only offered when its keys are set.
# A login whose email already has an account is only connected when both emails
# are verified (see apps/accounts/adapters.py and BACKEND.md section 5).
SOCIALACCOUNT_EMAIL_AUTHENTICATION = True
SOCIALACCOUNT_EMAIL_AUTHENTICATION_AUTO_CONNECT = True
SOCIALACCOUNT_STORE_TOKENS = False
SOCIALACCOUNT_PROVIDERS: dict[str, dict] = {}

GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")
GOOGLE_SECRET = os.environ.get("GOOGLE_SECRET", "")
if GOOGLE_CLIENT_ID and GOOGLE_SECRET:
    SOCIALACCOUNT_PROVIDERS["google"] = {
        "APPS": [{"client_id": GOOGLE_CLIENT_ID, "secret": GOOGLE_SECRET}],
        "SCOPE": ["profile", "email"],
        "AUTH_PARAMS": {"access_type": "online"},
    }

DISCORD_CLIENT_ID = os.environ.get("DISCORD_CLIENT_ID", "")
DISCORD_SECRET = os.environ.get("DISCORD_SECRET", "")
if DISCORD_CLIENT_ID and DISCORD_SECRET:
    SOCIALACCOUNT_PROVIDERS["discord"] = {
        "APPS": [{"client_id": DISCORD_CLIENT_ID, "secret": DISCORD_SECRET}],
        "SCOPE": ["identify", "email"],
    }

# --- Emails (Brevo) ---------------------------------------------------------

# Django 6.1 replaced EMAIL_BACKEND with MAILERS.
BREVO_API_KEY = os.environ.get("BREVO_API_KEY", "")
if BREVO_API_KEY:
    MAILERS = {
        "default": {
            "BACKEND": "anymail.backends.brevo.EmailBackend",
            "OPTIONS": {"api_key": BREVO_API_KEY},
        }
    }
else:
    # Local development: emails print in the terminal.
    MAILERS = {"default": {"BACKEND": "django.core.mail.backends.console.EmailBackend"}}

DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "Oinkcast <no-reply@oinkcast.com>")
BREVO_DAILY_LIMIT = env_int("BREVO_DAILY_LIMIT", 300)
# Where people can reach a human (emails, Terms, Privacy Policy). Must be a real mailbox.
SUPPORT_EMAIL = os.environ.get("SUPPORT_EMAIL", "support@oinkcast.com")

# --- CORS, CSRF and cookies (HOSTING.md section 7) --------------------------

CORS_ALLOWED_ORIGINS = [FRONTEND_URL]
CORS_ALLOW_CREDENTIALS = True
# The reset password page sends allauth its key in this header. Browsers ask first before sending
# a header that isn't on this list to another domain, and give up when the answer is no.
CORS_ALLOW_HEADERS = (*default_headers, "x-password-reset-key")
CSRF_TRUSTED_ORIGINS = [FRONTEND_URL]

# ".oinkcast.com" in production so the React app can read the CSRF cookie.
# The session cookie stays on the API's own domain.
COOKIE_DOMAIN = os.environ.get("COOKIE_DOMAIN", "")
CSRF_COOKIE_DOMAIN = COOKIE_DOMAIN or None
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = not DEBUG

# --- Security headers and HTTPS (SECURITY.md section 10) --------------------

X_FRAME_OPTIONS = "DENY"
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "strict-origin-when-cross-origin"
if not DEBUG:
    SECURE_SSL_REDIRECT = True
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    # Render's health check calls the wake-up ping over plain HTTP.
    SECURE_REDIRECT_EXEMPT = [r"^api/health$"]
    # Turn on (e.g. 31536000) once everything works on HTTPS.
    SECURE_HSTS_SECONDS = env_int("SECURE_HSTS_SECONDS", 0)

# --- Django Admin -----------------------------------------------------------

# Secret path for the Super Admin's Django Admin, e.g. "backstage-7f3k2/".
# Empty means Django Admin is switched off.
DJANGO_ADMIN_PATH = os.environ.get("DJANGO_ADMIN_PATH", "").strip("/")

# --- AI (Google AI Studio, Gemini API) --------------------------------------

# A Google AI Studio API key. Empty = AI acts as unavailable (BACKEND.md section 7).
AI_API_KEY = os.environ.get("AI_API_KEY", "")
# The free Gemini models to try, in order, each with its free tier limits. The
# format is in apps/ai/model_list.py and backend/.env.example. Empty = AI acts as unavailable.
AI_MODELS = os.environ.get("AI_MODELS", "")
# The most one model may take to answer, and the most one question may take
# across every model it tries.
AI_TIMEOUT_SECONDS = 10
AI_TOTAL_TIMEOUT_SECONDS = 15

# --- Time -------------------------------------------------------------------

LANGUAGE_CODE = "en-us"
# Times are stored in UTC. "Today" means a day in Manila (BACKEND.md section 5).
TIME_ZONE = "Asia/Manila"
USE_I18N = True
USE_TZ = True

# --- Static files -----------------------------------------------------------

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}

# --- Logging ----------------------------------------------------------------

# Never log passwords, tokens, API keys or session cookies (SECURITY.md section 17).
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "simple": {"format": "{asctime} {levelname} {name}: {message}", "style": "{"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "simple"},
    },
    "root": {"handlers": ["console"], "level": "INFO"},
    "loggers": {
        "django.db.backends": {"level": "WARNING"},
        "httpx2": {"level": "WARNING"},
    },
}
