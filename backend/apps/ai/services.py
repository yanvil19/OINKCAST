"""
AI features for V1: coin design checker, text moderation and the prediction helper.

What happens with each result (BACKEND.md section 7):

| Check             | Allowed         | Flagged                       | AI off, error or timeout       |
|-------------------|-----------------|-------------------------------|--------------------------------|
| Coin design       | approved        | pending_review + reason       | pending_review (never approve) |
| Text              | saved           | refused (content_flagged)     | saved + admin review queue     |
| Prediction helper | suggestion      | n/a                           | ai_unavailable error           |

Every AI call is counted in AIUsage. Only the prediction helper has a daily limit.
AI output is untrusted: it's checked and trimmed before anyone sees it.
"""

import base64
import logging
from dataclasses import dataclass
from enum import StrEnum
from typing import Any

from django.conf import settings
from django.db import transaction

from apps.accounts.models import User
from apps.ai import client, prompts
from apps.ai.errors import (
    AIDailyLimitError,
    AIDisabledError,
    AIHelperUnavailableError,
    AIIdeaNotAllowedError,
)
from apps.ai.models import AIUsage
from apps.common import clock
from apps.sitesettings.services import get_system_settings

logger = logging.getLogger(__name__)

QUESTION_MAX_LENGTH = 200
ANSWER_MAX_LENGTH = 60
RULES_MAX_LENGTH = 500
MIN_ANSWERS = 2
MAX_ANSWERS = 10
REASON_MAX_LENGTH = 300


class Verdict(StrEnum):
    ALLOWED = "allowed"
    FLAGGED = "flagged"
    UNAVAILABLE = "unavailable"


@dataclass(frozen=True)
class CheckResult:
    verdict: Verdict
    reason: str = ""


@dataclass(frozen=True)
class PredictionSuggestion:
    question: str
    answers: list[str]
    rules: str
    uses_left: int


def ai_features_enabled() -> bool:
    """AI is on when there's an API key and admins haven't switched it off."""
    return bool(settings.AI_API_KEY) and get_system_settings().ai_features_enabled


def count_ai_use(user: User, feature: str) -> None:
    """Add one to today's count for this feature (every AI call is counted)."""
    with transaction.atomic():
        usage, _created = AIUsage.objects.select_for_update().get_or_create(
            user=user, feature=feature, date=clock.manila_today()
        )
        usage.count += 1
        usage.save(update_fields=["count"])


# --- Text moderation --------------------------------------------------------


def check_text(*, user: User, texts: list[str]) -> CheckResult:
    """Check usernames and public room text against the Community Rules."""
    if not ai_features_enabled():
        return CheckResult(Verdict.UNAVAILABLE, "AI is off.")

    count_ai_use(user, AIUsage.Feature.TEXT_MODERATION)
    try:
        answer = client.ask_for_json(
            system_prompt=prompts.TEXT_MODERATION_SYSTEM_PROMPT,
            user_content=[{"type": "text", "text": prompts.wrap_user_text(texts)}],
            json_schema=prompts.TEXT_MODERATION_SCHEMA,
        )
    except client.AIUnavailableError as error:
        return CheckResult(Verdict.UNAVAILABLE, str(error))
    return read_check_answer(answer)


# --- Coin design check ------------------------------------------------------


def check_coin_design(*, user: User, png_bytes: bytes) -> CheckResult:
    """Look at a coin design image. Fails safe: no answer means pending review."""
    if not ai_features_enabled():
        return CheckResult(Verdict.UNAVAILABLE, "AI is off.")

    count_ai_use(user, AIUsage.Feature.COIN_CHECK)
    image_data = base64.standard_b64encode(png_bytes).decode("ascii")
    try:
        answer = client.ask_for_json(
            system_prompt=prompts.COIN_CHECK_SYSTEM_PROMPT,
            user_content=[
                {
                    "type": "image",
                    "source": {"type": "base64", "media_type": "image/png", "data": image_data},
                },
                {"type": "text", "text": "Check this coin design."},
            ],
            json_schema=prompts.COIN_CHECK_SCHEMA,
        )
    except client.AIUnavailableError as error:
        return CheckResult(Verdict.UNAVAILABLE, str(error))
    return read_check_answer(answer)


def read_check_answer(answer: dict[str, Any]) -> CheckResult:
    """Turn the AI's JSON into a CheckResult, treating anything unexpected as unavailable."""
    verdict = answer.get("verdict")
    reason = str(answer.get("reason", ""))[:REASON_MAX_LENGTH]
    if verdict == "allowed":
        return CheckResult(Verdict.ALLOWED, reason)
    if verdict == "flagged":
        return CheckResult(Verdict.FLAGGED, reason)
    return CheckResult(Verdict.UNAVAILABLE, "The AI answer had an unknown verdict.")


# --- Prediction helper ------------------------------------------------------


def prediction_helper_uses_left(user: User) -> int:
    """How many prediction helper uses the user has left today."""
    daily_limit = get_system_settings().ai_helper_daily_limit
    usage = AIUsage.objects.filter(
        user=user, feature=AIUsage.Feature.PREDICTION_HELPER, date=clock.manila_today()
    ).first()
    used_today = usage.count if usage is not None else 0
    return max(daily_limit - used_today, 0)


def use_prediction_helper_once(user: User) -> int:
    """
    Count one prediction helper use, refusing once the daily limit is reached.
    The AIUsage row is locked while checking and adding, so two requests at once
    can't go past the limit. Returns the uses left after this one.
    """
    daily_limit = get_system_settings().ai_helper_daily_limit
    with transaction.atomic():
        usage, _created = AIUsage.objects.select_for_update().get_or_create(
            user=user, feature=AIUsage.Feature.PREDICTION_HELPER, date=clock.manila_today()
        )
        if usage.count >= daily_limit:
            raise AIDailyLimitError()
        usage.count += 1
        usage.save(update_fields=["count"])
    return daily_limit - usage.count


def suggest_prediction(*, user: User, idea: str) -> PredictionSuggestion:
    """Turn a rough idea into a question, answers and result rules. Only a suggestion."""
    if not get_system_settings().ai_features_enabled:
        raise AIDisabledError()
    if not settings.AI_API_KEY:
        raise AIHelperUnavailableError()

    uses_left = use_prediction_helper_once(user)
    try:
        answer = client.ask_for_json(
            system_prompt=prompts.PREDICTION_HELPER_SYSTEM_PROMPT,
            user_content=[{"type": "text", "text": prompts.wrap_idea(idea)}],
            json_schema=prompts.PREDICTION_HELPER_SCHEMA,
            effort="medium",
        )
    except client.AIUnavailableError as error:
        raise AIHelperUnavailableError() from error

    return clean_prediction_suggestion(answer, uses_left=uses_left)


def clean_prediction_suggestion(answer: dict[str, Any], *, uses_left: int) -> PredictionSuggestion:
    """Treat the AI's answer as untrusted input: trim it to the normal limits."""
    question = str(answer.get("question", "")).strip()[:QUESTION_MAX_LENGTH]
    rules = str(answer.get("rules", "")).strip()[:RULES_MAX_LENGTH]

    raw_answers = answer.get("answers", [])
    if not isinstance(raw_answers, list):
        raw_answers = []

    cleaned_answers: list[str] = []
    seen_answers: set[str] = set()
    for raw_answer in raw_answers:
        answer_text = str(raw_answer).strip()[:ANSWER_MAX_LENGTH]
        if not answer_text or answer_text.lower() in seen_answers:
            continue
        seen_answers.add(answer_text.lower())
        cleaned_answers.append(answer_text)
    cleaned_answers = cleaned_answers[:MAX_ANSWERS]

    if not question or len(cleaned_answers) < MIN_ANSWERS:
        raise AIIdeaNotAllowedError()

    return PredictionSuggestion(
        question=question,
        answers=cleaned_answers,
        rules=rules,
        uses_left=uses_left,
    )
