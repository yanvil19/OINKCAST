"""
The only file that talks to the AI provider (Claude, through the anthropic SDK).

Everything else calls apps/ai/services.py, so switching providers later only
touches this file (oinkcast-v1.md, "Decisions Made").

Rules (BACKEND.md section 7, SECURITY.md section 12):
- The API key only lives in the server's environment.
- Every call has a 10-second timeout and is never retried inside the request,
  so a slow AI can't hold a page for long.
- Never call this while holding database row locks.
- The answer is untrusted: callers validate it before using it.
"""

import json
import logging
from functools import lru_cache
from typing import Any

import anthropic
from django.conf import settings

logger = logging.getLogger(__name__)

# Room for the model's short thinking plus the JSON answer.
DEFAULT_MAX_TOKENS = 2048


class AIUnavailableError(Exception):
    """The AI gave no usable answer: no key, timeout, API error, refusal or broken JSON."""


@lru_cache(maxsize=1)
def get_client(api_key: str) -> anthropic.Anthropic:
    """One shared client (it keeps connections open between calls)."""
    return anthropic.Anthropic(
        api_key=api_key,
        timeout=settings.AI_TIMEOUT_SECONDS,
        max_retries=0,
    )


def ask_for_json(
    *,
    system_prompt: str,
    user_content: list[dict[str, Any]],
    json_schema: dict[str, Any],
    effort: str = "low",
    max_tokens: int = DEFAULT_MAX_TOKENS,
) -> dict[str, Any]:
    """
    Ask Claude for an answer shaped like `json_schema` (structured outputs).

    `user_content` is a list of content blocks (text, and images for the coin
    check). Raises AIUnavailableError when there's no usable answer.
    """
    if not settings.AI_API_KEY:
        raise AIUnavailableError("No AI API key is set.")

    client = get_client(settings.AI_API_KEY)
    try:
        response = client.messages.create(
            model=settings.AI_MODEL,
            max_tokens=max_tokens,
            system=system_prompt,
            messages=[{"role": "user", "content": user_content}],
            output_config={
                "effort": effort,
                "format": {"type": "json_schema", "schema": json_schema},
            },
        )
    except anthropic.APITimeoutError as error:
        logger.warning("AI request timed out after %s seconds.", settings.AI_TIMEOUT_SECONDS)
        raise AIUnavailableError("The AI took too long to answer.") from error
    except anthropic.APIConnectionError as error:
        logger.warning("Could not reach the AI provider.")
        raise AIUnavailableError("Could not reach the AI.") from error
    except anthropic.RateLimitError as error:
        logger.warning("AI rate limit reached (request id %s).", error.request_id)
        raise AIUnavailableError("The AI is busy right now.") from error
    except anthropic.APIStatusError as error:
        logger.error("AI request failed with status %s (request id %s).", error.status_code, error.request_id)
        raise AIUnavailableError("The AI request failed.") from error

    # Check why the answer stopped before reading it.
    if response.stop_reason == "refusal":
        logger.info("The AI declined to answer (request id %s).", response._request_id)
        raise AIUnavailableError("The AI declined to answer.")
    if response.stop_reason == "max_tokens":
        logger.warning("The AI answer was cut off (request id %s).", response._request_id)
        raise AIUnavailableError("The AI answer was cut off.")

    # A response can start with thinking blocks, so find the text block by type.
    answer_text = next((block.text for block in response.content if block.type == "text"), None)
    if answer_text is None:
        raise AIUnavailableError("The AI answer had no text.")

    try:
        answer = json.loads(answer_text)
    except json.JSONDecodeError as error:
        raise AIUnavailableError("The AI answer wasn't valid JSON.") from error
    if not isinstance(answer, dict):
        raise AIUnavailableError("The AI answer wasn't a JSON object.")
    return answer
