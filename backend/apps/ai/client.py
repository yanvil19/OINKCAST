"""
The only file that talks to the AI provider (Google's Gemini API, through the google-genai SDK).

Everything else calls apps/ai/services.py, so switching providers later only
touches this file and the model list (oinkcast-v1.md, "Decisions Made").

Oinkcast uses the free tier of Google AI Studio. AI_MODELS lists the free models
in the order they're tried, with their limits. A model that is at one of its
limits, or that doesn't answer, is skipped and the next one is asked instead
(model_limits.py keeps the counts).

Rules (BACKEND.md section 7, SECURITY.md section 12):
- The API key only lives in the server's environment.
- One model gets at most AI_TIMEOUT_SECONDS and one question at most
  AI_TOTAL_TIMEOUT_SECONDS across every model it tries, so a slow AI can't hold
  a page for long. The SDK never retries by itself.
- Never call this while holding database row locks.
- The answer is untrusted: callers validate it before using it.
"""

import json
import logging
import time
from enum import StrEnum
from functools import lru_cache
from typing import Any

import httpx2
from django.conf import settings
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from apps.ai import model_limits
from apps.ai.model_list import AIModel, get_model_list

logger = logging.getLogger(__name__)

# Room for the model's thinking plus the JSON answer (thinking counts as output).
DEFAULT_MAX_OUTPUT_TOKENS = 4096

# Don't start asking another model with less time than this left.
MIN_SECONDS_FOR_ONE_MODEL = 2

# How long a model is skipped after it fails. A model at its daily limit rests
# until Google's day ends instead (see seconds_to_rest_after_limit).
REST_AFTER_MINUTE_LIMIT_SECONDS = model_limits.MINUTE
REST_AFTER_ERROR_SECONDS = model_limits.MINUTE
REST_AFTER_MODEL_NOT_FOUND_SECONDS = model_limits.HOUR

# Google answers these when the API key is wrong or blocked. Every model uses
# the same key, so there's no point asking the next one.
API_KEY_REFUSED_STATUS_CODES = (401, 403)
RATE_LIMIT_STATUS_CODE = 429
MODEL_NOT_FOUND_STATUS_CODE = 404

# One attempt per model: ask_for_json moves on to the next model instead of retrying.
GEMINI_HTTP_OPTIONS = types.HttpOptions(retry_options=types.HttpRetryOptions(attempts=1))


class ThinkingEffort(StrEnum):
    """How much the model thinks before answering. More thinking is slower."""

    LOW = "low"
    MEDIUM = "medium"


# Gemini 2.5 models only understand a thinking budget in tokens (0 = no thinking).
# Newer models only understand a thinking level, and every one supports "low" and "medium".
GEMINI_2_5_MODEL_PREFIX = "gemini-2.5-"
GEMINI_2_5_THINKING_BUDGETS = {
    ThinkingEffort.LOW: 0,
    ThinkingEffort.MEDIUM: 1024,
}
THINKING_LEVELS = {
    ThinkingEffort.LOW: types.ThinkingLevel.LOW,
    ThinkingEffort.MEDIUM: types.ThinkingLevel.MEDIUM,
}


class AIUnavailableError(Exception):
    """The AI gave no usable answer: no key or models, every model busy or down, a refusal or broken JSON."""


class ModelCouldNotAnswerError(Exception):
    """This one model couldn't answer right now, so the next model in the list gets a turn."""


def is_configured() -> bool:
    """The AI can be used when there's an API key and at least one model."""
    return bool(settings.AI_API_KEY) and len(get_model_list()) > 0


@lru_cache(maxsize=1)
def get_client(api_key: str) -> genai.Client:
    """One shared client (it keeps connections open between calls)."""
    return genai.Client(api_key=api_key, http_options=GEMINI_HTTP_OPTIONS)


def ask_for_json(
    *,
    system_prompt: str,
    text: str,
    json_schema: dict[str, Any],
    png_image: bytes | None = None,
    thinking: ThinkingEffort = ThinkingEffort.LOW,
    max_output_tokens: int = DEFAULT_MAX_OUTPUT_TOKENS,
) -> dict[str, Any]:
    """
    Ask for an answer shaped like `json_schema`, trying the models in AI_MODELS in order.

    `text` is the message to answer, and `png_image` is shown with it (the coin
    check). Raises AIUnavailableError when there's no usable answer.
    """
    if not is_configured():
        raise AIUnavailableError("No AI API key or models are set.")

    message_parts: list[types.Part] = []
    if png_image is not None:
        message_parts.append(types.Part.from_bytes(data=png_image, mime_type="image/png"))
    message_parts.append(types.Part.from_text(text=text))

    deadline = time.monotonic() + settings.AI_TOTAL_TIMEOUT_SECONDS
    for model in get_model_list():
        if not model_limits.has_room_for_one_more_request(model):
            continue

        seconds_left = deadline - time.monotonic()
        if seconds_left < MIN_SECONDS_FOR_ONE_MODEL:
            logger.warning("No time left to ask another AI model.")
            break

        timeout_seconds = min(settings.AI_TIMEOUT_SECONDS, seconds_left)
        config = types.GenerateContentConfig(
            system_instruction=system_prompt,
            response_mime_type="application/json",
            response_json_schema=json_schema,
            thinking_config=thinking_config_for(model, thinking),
            max_output_tokens=max_output_tokens,
            http_options=types.HttpOptions(timeout=seconds_to_milliseconds(timeout_seconds)),
        )
        try:
            response = ask_one_model(model, message_parts, config)
        except ModelCouldNotAnswerError:
            continue
        return read_json_answer(response, model)

    raise AIUnavailableError("Every AI model is busy or down right now.")


def ask_one_model(
    model: AIModel, message_parts: list[types.Part], config: types.GenerateContentConfig
) -> types.GenerateContentResponse:
    """
    Send the question to one model and count it against that model's limits.

    Raises ModelCouldNotAnswerError (after resting the model) when the model is
    at a limit, missing, slow or down, and AIUnavailableError when Google
    refuses the API key.
    """
    model_limits.count_request(model)
    try:
        response = get_client(settings.AI_API_KEY).models.generate_content(
            model=model.model_id,
            contents=message_parts,
            config=config,
        )
    except genai_errors.APIError as error:
        if error.code in API_KEY_REFUSED_STATUS_CODES:
            logger.error("Google refused the AI API key (status %s): %s", error.code, error.message)
            raise AIUnavailableError("The AI API key was refused.") from error
        rest_after_error(model, error)
        raise ModelCouldNotAnswerError() from error
    except httpx2.TransportError as error:
        # Timeouts, and the network not reaching Google at all.
        logger.warning(
            "AI model %s timed out or couldn't be reached: %s", model.model_id, type(error).__name__
        )
        model_limits.rest_model(model, REST_AFTER_ERROR_SECONDS)
        raise ModelCouldNotAnswerError() from error

    token_count = response.usage_metadata.total_token_count if response.usage_metadata else None
    model_limits.count_tokens(model, token_count or 0)
    return response


def rest_after_error(model: AIModel, error: genai_errors.APIError) -> None:
    """Rest a model that answered with an error, for longer when the error won't go away soon."""
    if error.code == RATE_LIMIT_STATUS_CODE:
        rest_seconds = seconds_to_rest_after_limit(error)
        logger.info(
            "AI model %s is at a Google limit. Skipping it for %s seconds.", model.model_id, rest_seconds
        )
    elif error.code == MODEL_NOT_FOUND_STATUS_CODE:
        rest_seconds = REST_AFTER_MODEL_NOT_FOUND_SECONDS
        logger.error("AI model %s wasn't found. Check its id in AI_MODELS.", model.model_id)
    else:
        rest_seconds = REST_AFTER_ERROR_SECONDS
        logger.warning("AI model %s failed with status %s: %s", model.model_id, error.code, error.message)
    model_limits.rest_model(model, rest_seconds)


def seconds_to_rest_after_limit(error: genai_errors.APIError) -> int:
    """
    Google names the limit it hit in the error details. A daily one ("PerDay" in
    its quota id) lasts until Google's day ends. Any other limit is per minute.
    """
    error_details = json.dumps(error.details)
    if "PerDay" in error_details:
        return model_limits.seconds_until_google_day_ends()
    return REST_AFTER_MINUTE_LIMIT_SECONDS


def thinking_config_for(model: AIModel, thinking: ThinkingEffort) -> types.ThinkingConfig:
    """Gemini 2.5 models take a thinking budget, newer models a thinking level."""
    if model.model_id.startswith(GEMINI_2_5_MODEL_PREFIX):
        return types.ThinkingConfig(thinking_budget=GEMINI_2_5_THINKING_BUDGETS[thinking])
    return types.ThinkingConfig(thinking_level=THINKING_LEVELS[thinking])


def seconds_to_milliseconds(seconds: float) -> int:
    return int(seconds * 1000)


def read_json_answer(response: types.GenerateContentResponse, model: AIModel) -> dict[str, Any]:
    """Check the model's answer before using it: it must be finished, valid JSON and an object."""
    if response.prompt_feedback is not None and response.prompt_feedback.block_reason is not None:
        logger.info(
            "AI model %s declined the question (%s).", model.model_id, response.prompt_feedback.block_reason
        )
        raise AIUnavailableError("The AI declined to answer.")
    if not response.candidates:
        raise AIUnavailableError("The AI gave no answer.")

    # Check why the answer stopped before reading it.
    finish_reason = response.candidates[0].finish_reason
    if finish_reason == types.FinishReason.MAX_TOKENS:
        logger.warning("The answer from AI model %s was cut off.", model.model_id)
        raise AIUnavailableError("The AI answer was cut off.")
    if finish_reason != types.FinishReason.STOP:
        logger.info("AI model %s stopped early (%s).", model.model_id, finish_reason)
        raise AIUnavailableError("The AI declined to answer.")

    # .text leaves out the model's thinking and joins the answer's text parts.
    answer_text = response.text
    if not answer_text:
        raise AIUnavailableError("The AI answer had no text.")

    try:
        answer = json.loads(answer_text)
    except json.JSONDecodeError as error:
        raise AIUnavailableError("The AI answer wasn't valid JSON.") from error
    if not isinstance(answer, dict):
        raise AIUnavailableError("The AI answer wasn't a JSON object.")
    return answer
