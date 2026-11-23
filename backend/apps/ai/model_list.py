"""
The Gemini models Oinkcast may use, read from the AI_MODELS environment variable.

Each model is written as its model id followed by its free tier limits from Google AI Studio:

    gemini-3.5-flash-lite rpm=15 tpm=250000 rpd=500

rpm = requests per minute, tpm = tokens per minute, rpd = requests per day.
Models are separated by new lines or commas, and are tried in the order they're
written (BACKEND.md section 7). See backend/.env.example for the full list.
"""

import re
from dataclasses import dataclass
from functools import lru_cache

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured

# The short names used in AI_MODELS, and the AIModel field each one fills.
LIMIT_FIELDS_BY_SHORT_NAME = {
    "rpm": "requests_per_minute",
    "tpm": "tokens_per_minute",
    "rpd": "requests_per_day",
}


@dataclass(frozen=True)
class AIModel:
    """One Gemini model and the free tier limits Google gives it."""

    model_id: str
    requests_per_minute: int
    tokens_per_minute: int
    requests_per_day: int


def get_model_list() -> tuple[AIModel, ...]:
    """The models from AI_MODELS, in the order they're tried. Empty when none are set."""
    return read_model_list(settings.AI_MODELS)


@lru_cache(maxsize=4)
def read_model_list(models_text: str) -> tuple[AIModel, ...]:
    """Read every model written in `models_text`. Raises ImproperlyConfigured on a typo."""
    entries = re.split(r"[,\n]", models_text)
    models = [read_model_entry(entry) for entry in entries if entry.strip()]

    model_ids = [model.model_id for model in models]
    if len(set(model_ids)) != len(model_ids):
        raise ImproperlyConfigured("AI_MODELS lists the same model twice.")
    return tuple(models)


def read_model_entry(entry: str) -> AIModel:
    """Read one model, like "gemini-3.5-flash-lite rpm=15 tpm=250000 rpd=500"."""
    model_id, *limit_texts = entry.split()

    limits: dict[str, int] = {}
    for limit_text in limit_texts:
        short_name, _equals_sign, value = limit_text.partition("=")
        if short_name not in LIMIT_FIELDS_BY_SHORT_NAME or not value.isdigit():
            raise ImproperlyConfigured(
                f"AI_MODELS: can't read {limit_text!r} for {model_id}. "
                "Write the limits as rpm=, tpm= and rpd= with whole numbers."
            )
        limits[LIMIT_FIELDS_BY_SHORT_NAME[short_name]] = int(value)

    missing_short_names = [
        short_name for short_name, field in LIMIT_FIELDS_BY_SHORT_NAME.items() if field not in limits
    ]
    if missing_short_names:
        raise ImproperlyConfigured(f"AI_MODELS: {model_id} is missing {', '.join(missing_short_names)}.")

    return AIModel(model_id=model_id, **limits)
