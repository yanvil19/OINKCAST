"""
Tests for the Gemini client: reading AI_MODELS, keeping each model under its
limits, and handing over to the next model. A fake stands in for Google
(the last tests use the real SDK with a fake Google behind it, never the network).

The test settings list two models (config/test_settings.py):
- test-model-a: rpm=2 tpm=1000 rpd=3
- gemini-2.5-test-model-b: rpm=5 tpm=1000 rpd=10
"""

import json
from datetime import datetime
from typing import Any

import httpx2
import pytest
from django.core.exceptions import ImproperlyConfigured
from google import genai
from google.genai import errors as genai_errors
from google.genai import types

from apps.ai import client, model_limits, prompts
from apps.ai.model_list import AIModel, read_model_list
from apps.common import clock

MODEL_A = "test-model-a"
MODEL_B = "gemini-2.5-test-model-b"
ALLOWED = {"verdict": "allowed", "reason": "Friendly text."}
# 11 p.m. in Los Angeles, one hour before Google's day ends.
LATE_EVENING_IN_LOS_ANGELES = datetime.fromisoformat("2026-11-23T23:00:00-08:00")


class FakeGeminiModels:
    """Stands in for client.models: answers each model with the next answer queued for it."""

    def __init__(self) -> None:
        self.answers_by_model_id: dict[str, list[types.GenerateContentResponse | Exception]] = {}
        self.requests: list[dict[str, Any]] = []

    def queue(self, model_id: str, *answers: types.GenerateContentResponse | Exception) -> None:
        self.answers_by_model_id.setdefault(model_id, []).extend(answers)

    def generate_content(
        self, *, model: str, contents: list[types.Part], config: types.GenerateContentConfig
    ) -> types.GenerateContentResponse:
        self.requests.append({"model": model, "contents": contents, "config": config})
        answer = self.answers_by_model_id[model].pop(0)
        if isinstance(answer, Exception):
            raise answer
        return answer

    def asked_models(self) -> list[str]:
        return [request["model"] for request in self.requests]


class FakeGeminiClient:
    def __init__(self) -> None:
        self.models = FakeGeminiModels()


@pytest.fixture
def fake_gemini(settings: Any, monkeypatch: pytest.MonkeyPatch) -> FakeGeminiModels:
    """Turn AI on and answer with a fake Google. Queue answers with fake_gemini.queue(model_id, ...)."""
    settings.AI_API_KEY = "test-key"
    fake_client = FakeGeminiClient()
    monkeypatch.setattr(client, "get_client", lambda api_key: fake_client)
    return fake_client.models


@pytest.fixture
def frozen_clock(monkeypatch: pytest.MonkeyPatch) -> None:
    """Stop the clock at 11 p.m. in Los Angeles."""
    monkeypatch.setattr(clock, "now", lambda: LATE_EVENING_IN_LOS_ANGELES)


def json_answer(answer: dict[str, Any], *, token_count: int = 100) -> types.GenerateContentResponse:
    return text_answer(json.dumps(answer), token_count=token_count)


def text_answer(
    text: str,
    *,
    token_count: int = 100,
    finish_reason: types.FinishReason = types.FinishReason.STOP,
) -> types.GenerateContentResponse:
    content = types.Content(role="model", parts=[types.Part(text=text)])
    return types.GenerateContentResponse(
        candidates=[types.Candidate(content=content, finish_reason=finish_reason)],
        usage_metadata=types.GenerateContentResponseUsageMetadata(total_token_count=token_count),
    )


def google_error(status_code: int, *, quota_id: str = "") -> genai_errors.APIError:
    """An error shaped like Google's, with the limit it hit in the details when `quota_id` is given."""
    details = []
    if quota_id:
        details.append(
            {"@type": "type.googleapis.com/google.rpc.QuotaFailure", "violations": [{"quotaId": quota_id}]}
        )
    body = {"error": {"code": status_code, "message": "Test error.", "status": "TEST", "details": details}}
    if status_code >= 500:
        return genai_errors.ServerError(status_code, body)
    return genai_errors.ClientError(status_code, body)


def ask(*, png_image: bytes | None = None) -> dict[str, Any]:
    return client.ask_for_json(
        system_prompt=prompts.TEXT_MODERATION_SYSTEM_PROMPT,
        text=prompts.wrap_user_text(["Pink team wins"]),
        json_schema=prompts.TEXT_MODERATION_SCHEMA,
        png_image=png_image,
    )


def make_model(
    *, requests_per_minute: int = 5, tokens_per_minute: int = 1000, requests_per_day: int = 10
) -> AIModel:
    return AIModel(
        model_id="limits-test-model",
        requests_per_minute=requests_per_minute,
        tokens_per_minute=tokens_per_minute,
        requests_per_day=requests_per_day,
    )


# --- Reading AI_MODELS ------------------------------------------------------


def test_model_list_keeps_the_order_and_limits_of_each_model() -> None:
    models_text = "\ngemini-a rpm=15 tpm=250000 rpd=500\ngemini-b rpm=5 tpm=250000 rpd=20\n"

    models = read_model_list(models_text)

    assert models == (
        AIModel(model_id="gemini-a", requests_per_minute=15, tokens_per_minute=250000, requests_per_day=500),
        AIModel(model_id="gemini-b", requests_per_minute=5, tokens_per_minute=250000, requests_per_day=20),
    )


def test_model_list_can_be_written_on_one_line_with_commas() -> None:
    models = read_model_list("gemini-a rpm=1 tpm=2 rpd=3, gemini-b rpm=4 tpm=5 rpd=6,")

    assert [model.model_id for model in models] == ["gemini-a", "gemini-b"]


@pytest.mark.parametrize(
    "models_text",
    [
        "gemini-a rpm=1 tpm=2 rdp=3",
        "gemini-a rpm=1 tpm=2",
        "gemini-a rpm=1 tpm=2 rpd=many",
        "gemini-a rpm=1 tpm=2 rpd=3, gemini-a rpm=1 tpm=2 rpd=3",
    ],
    ids=["misspelled limit", "missing limit", "not a number", "same model twice"],
)
def test_model_list_with_a_typo_stops_the_server(models_text: str) -> None:
    with pytest.raises(ImproperlyConfigured):
        read_model_list(models_text)


def test_ai_is_unavailable_without_models(fake_gemini: FakeGeminiModels, settings: Any) -> None:
    settings.AI_MODELS = ""

    with pytest.raises(client.AIUnavailableError):
        ask()

    assert client.is_configured() is False
    assert fake_gemini.requests == []


# --- Keeping each model under its limits ------------------------------------


def test_model_has_no_room_after_its_requests_per_minute(frozen_clock: None) -> None:
    model = make_model(requests_per_minute=2)

    model_limits.count_request(model)
    model_limits.count_request(model)

    assert model_limits.has_room_for_one_more_request(model) is False


def test_model_has_room_again_in_the_next_minute(frozen_clock: None, monkeypatch: pytest.MonkeyPatch) -> None:
    model = make_model(requests_per_minute=1)
    model_limits.count_request(model)

    monkeypatch.setattr(clock, "now", lambda: datetime.fromisoformat("2026-11-23T23:01:00-08:00"))

    assert model_limits.has_room_for_one_more_request(model) is True


def test_model_has_no_room_after_its_tokens_per_minute(frozen_clock: None) -> None:
    model = make_model(tokens_per_minute=1000)

    model_limits.count_tokens(model, 1000)

    assert model_limits.has_room_for_one_more_request(model) is False


def test_daily_count_starts_again_at_midnight_in_los_angeles(
    frozen_clock: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    model = make_model(requests_per_day=1)
    model_limits.count_request(model)
    assert model_limits.has_room_for_one_more_request(model) is False

    monkeypatch.setattr(clock, "now", lambda: datetime.fromisoformat("2026-11-24T00:00:30-08:00"))

    assert model_limits.has_room_for_one_more_request(model) is True


def test_resting_model_has_no_room() -> None:
    model = make_model()

    model_limits.rest_model(model, 60)

    assert model_limits.has_room_for_one_more_request(model) is False


def test_google_day_ends_at_midnight_in_los_angeles(frozen_clock: None) -> None:
    assert model_limits.seconds_until_google_day_ends() == 60 * 60


# --- Asking the models in order ---------------------------------------------


def test_first_model_answers_when_it_has_room(fake_gemini: FakeGeminiModels) -> None:
    fake_gemini.queue(MODEL_A, json_answer(ALLOWED))

    answer = ask()

    assert answer == ALLOWED
    assert fake_gemini.asked_models() == [MODEL_A]


def test_model_at_googles_limit_hands_over_to_the_next(fake_gemini: FakeGeminiModels) -> None:
    fake_gemini.queue(MODEL_A, google_error(429))
    fake_gemini.queue(MODEL_B, json_answer(ALLOWED), json_answer(ALLOWED))

    first_answer = ask()
    second_answer = ask()

    assert first_answer == second_answer == ALLOWED
    # Model A rests after Google's "limit reached", so the second question skips it.
    assert fake_gemini.asked_models() == [MODEL_A, MODEL_B, MODEL_B]


def test_model_at_its_daily_limit_rests_until_googles_day_ends(
    fake_gemini: FakeGeminiModels, frozen_clock: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    rests: list[tuple[str, int]] = []
    monkeypatch.setattr(
        model_limits, "rest_model", lambda model, seconds: rests.append((model.model_id, seconds))
    )
    fake_gemini.queue(
        MODEL_A, google_error(429, quota_id="GenerateRequestsPerDayPerProjectPerModel-FreeTier")
    )
    fake_gemini.queue(MODEL_B, json_answer(ALLOWED))

    ask()

    assert rests == [(MODEL_A, 60 * 60)]


def test_model_at_our_own_count_of_its_limit_is_skipped(fake_gemini: FakeGeminiModels) -> None:
    # Model A allows 2 requests a minute.
    fake_gemini.queue(MODEL_A, json_answer(ALLOWED), json_answer(ALLOWED))
    fake_gemini.queue(MODEL_B, json_answer(ALLOWED))

    for _question in range(3):
        ask()

    assert fake_gemini.asked_models() == [MODEL_A, MODEL_A, MODEL_B]


def test_answer_tokens_count_against_the_models_minute(fake_gemini: FakeGeminiModels) -> None:
    # Model A allows 1000 tokens a minute.
    fake_gemini.queue(MODEL_A, json_answer(ALLOWED, token_count=1000))
    fake_gemini.queue(MODEL_B, json_answer(ALLOWED))

    ask()
    ask()

    assert fake_gemini.asked_models() == [MODEL_A, MODEL_B]


@pytest.mark.parametrize(
    "failure",
    [
        google_error(404),
        google_error(500),
        google_error(503),
        google_error(400),
        httpx2.ReadTimeout("Too slow."),
    ],
    ids=["model not found", "server error", "overloaded", "request not accepted", "timeout"],
)
def test_model_that_cannot_answer_hands_over_to_the_next(
    fake_gemini: FakeGeminiModels, failure: Exception
) -> None:
    fake_gemini.queue(MODEL_A, failure)
    fake_gemini.queue(MODEL_B, json_answer(ALLOWED))

    answer = ask()

    assert answer == ALLOWED
    assert fake_gemini.asked_models() == [MODEL_A, MODEL_B]


def test_refused_api_key_stops_without_asking_other_models(fake_gemini: FakeGeminiModels) -> None:
    fake_gemini.queue(MODEL_A, google_error(401))

    with pytest.raises(client.AIUnavailableError):
        ask()

    assert fake_gemini.asked_models() == [MODEL_A]


def test_ai_is_unavailable_when_every_model_is_busy(fake_gemini: FakeGeminiModels) -> None:
    fake_gemini.queue(MODEL_A, google_error(429))
    fake_gemini.queue(MODEL_B, google_error(429))

    with pytest.raises(client.AIUnavailableError):
        ask()


@pytest.mark.parametrize(
    "unusable_answer",
    [
        text_answer("not json"),
        text_answer('["a list"]'),
        text_answer('{"verdict": "allow', finish_reason=types.FinishReason.MAX_TOKENS),
        text_answer("", finish_reason=types.FinishReason.SAFETY),
    ],
    ids=["broken json", "not an object", "cut off", "declined"],
)
def test_unusable_answer_is_unavailable_without_asking_other_models(
    fake_gemini: FakeGeminiModels, unusable_answer: types.GenerateContentResponse
) -> None:
    fake_gemini.queue(MODEL_A, unusable_answer)

    with pytest.raises(client.AIUnavailableError):
        ask()

    assert fake_gemini.asked_models() == [MODEL_A]


def test_no_time_left_means_no_model_is_asked(fake_gemini: FakeGeminiModels, settings: Any) -> None:
    settings.AI_TOTAL_TIMEOUT_SECONDS = client.MIN_SECONDS_FOR_ONE_MODEL - 1

    with pytest.raises(client.AIUnavailableError):
        ask()

    assert fake_gemini.requests == []


def test_request_asks_for_json_within_the_model_timeout(fake_gemini: FakeGeminiModels, settings: Any) -> None:
    fake_gemini.queue(MODEL_A, json_answer(ALLOWED))

    ask()

    config = fake_gemini.requests[0]["config"]
    assert config.system_instruction == prompts.TEXT_MODERATION_SYSTEM_PROMPT
    assert config.response_mime_type == "application/json"
    assert config.response_json_schema == prompts.TEXT_MODERATION_SCHEMA
    assert config.http_options.timeout == settings.AI_TIMEOUT_SECONDS * 1000


def test_coin_image_is_sent_before_the_text(fake_gemini: FakeGeminiModels) -> None:
    fake_gemini.queue(MODEL_A, json_answer(ALLOWED))

    ask(png_image=b"\x89PNG fake image")

    image_part, text_part = fake_gemini.requests[0]["contents"]
    assert (image_part.inline_data.mime_type, image_part.inline_data.data) == (
        "image/png",
        b"\x89PNG fake image",
    )
    assert "Pink team wins" in text_part.text


@pytest.mark.parametrize(
    ("model_id", "thinking", "expected_config"),
    [
        ("gemini-3.5-flash-lite", client.ThinkingEffort.LOW, types.ThinkingConfig(thinking_level="LOW")),
        ("gemini-4-hydrogen", client.ThinkingEffort.MEDIUM, types.ThinkingConfig(thinking_level="MEDIUM")),
        ("gemini-2.5-flash-lite", client.ThinkingEffort.LOW, types.ThinkingConfig(thinking_budget=0)),
        ("gemini-2.5-flash", client.ThinkingEffort.MEDIUM, types.ThinkingConfig(thinking_budget=1024)),
    ],
)
def test_gemini_2_5_models_get_a_thinking_budget_and_newer_ones_a_level(
    model_id: str, thinking: client.ThinkingEffort, expected_config: types.ThinkingConfig
) -> None:
    model = AIModel(model_id=model_id, requests_per_minute=1, tokens_per_minute=1, requests_per_day=1)

    assert client.thinking_config_for(model, thinking) == expected_config


# --- The real SDK -----------------------------------------------------------


def google_over_mock_transport(model_a_reply: httpx2.Response | Exception) -> tuple[genai.Client, list[str]]:
    """
    A real genai.Client whose HTTP requests go to a fake Google (no network).
    Model A gets `model_a_reply`, model B a good answer. Returns the client and the asked model ids.
    """
    asked_models: list[str] = []

    def answer_request(request: httpx2.Request) -> httpx2.Response:
        model_id = request.url.path.split("/models/")[1].split(":")[0]
        asked_models.append(model_id)
        if model_id == MODEL_A:
            if isinstance(model_a_reply, Exception):
                raise model_a_reply
            return model_a_reply
        good_answer = {
            "candidates": [
                {
                    "content": {"role": "model", "parts": [{"text": json.dumps(ALLOWED)}]},
                    "finishReason": "STOP",
                }
            ],
            "usageMetadata": {"totalTokenCount": 60},
        }
        return httpx2.Response(200, json=good_answer)

    # Oinkcast's own HTTP options (no retries), with the fake Google as the transport.
    http_client = httpx2.Client(transport=httpx2.MockTransport(answer_request))
    http_options = client.GEMINI_HTTP_OPTIONS.model_copy(update={"httpx_client": http_client})
    real_client = genai.Client(api_key="test-key", http_options=http_options)
    return real_client, asked_models


DAILY_LIMIT_REPLY = httpx2.Response(
    429,
    json={
        "error": {
            "code": 429,
            "status": "RESOURCE_EXHAUSTED",
            "message": "Quota exceeded.",
            "details": [
                {
                    "@type": "type.googleapis.com/google.rpc.QuotaFailure",
                    "violations": [{"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier"}],
                }
            ],
        }
    },
)
OVERLOADED_REPLY = httpx2.Response(
    503, json={"error": {"code": 503, "status": "UNAVAILABLE", "message": "Busy."}}
)


@pytest.mark.parametrize(
    "model_a_reply",
    [DAILY_LIMIT_REPLY, OVERLOADED_REPLY, httpx2.ReadTimeout("Too slow.")],
    ids=["daily limit", "overloaded", "timeout"],
)
def test_real_sdk_errors_hand_over_to_the_next_model_without_retrying(
    settings: Any, monkeypatch: pytest.MonkeyPatch, model_a_reply: httpx2.Response | Exception
) -> None:
    settings.AI_API_KEY = "test-key"
    real_client, asked_models = google_over_mock_transport(model_a_reply)
    monkeypatch.setattr(client, "get_client", lambda api_key: real_client)

    answer = ask()

    assert answer == ALLOWED
    assert asked_models == [MODEL_A, MODEL_B]
