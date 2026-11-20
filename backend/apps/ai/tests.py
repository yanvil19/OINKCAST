"""AI tests: the prediction helper and text moderation, with a fake AI (never the real one)."""

import pytest

from apps.accounts import services as account_services
from apps.ai.client import AIUnavailableError
from apps.ai.models import AIUsage
from apps.common.errors import ContentFlaggedError
from apps.moderation.models import FlaggedContent
from apps.rooms import services as room_services
from apps.rooms.models import Room
from conftest import change_settings, owner_of

GOOD_SUGGESTION = {
    "question": "Who wins the cook-off on Friday?",
    "answers": ["Team Pink", "Team Blue", "team pink", ""],
    "rules": "Decided by the judges' final score.",
}


def ask_helper(client, room, idea: str = "cook-off friday who wins"):
    return client.post(
        "/api/ai/prediction-helper", {"room_id": room.pk, "idea": idea}, content_type="application/json"
    )


# --- Prediction helper ------------------------------------------------------


def test_helper_suggests_a_cleaned_up_prediction(make_room, fake_ai, api_client) -> None:
    calls = fake_ai(GOOD_SUGGESTION)
    room = make_room()

    response = ask_helper(api_client(owner_of(room)), room)

    assert response.status_code == 200
    assert response.json() == {
        "question": "Who wins the cook-off on Friday?",
        "answers": ["Team Pink", "Team Blue"],
        "rules": "Decided by the judges' final score.",
        "uses_left": 4,
    }
    # The idea is sent wrapped as user text, never mixed into the instructions.
    assert "cook-off friday who wins" in calls[0]["user_content"][0]["text"]
    assert "cook-off friday who wins" not in calls[0]["system_prompt"]


def test_helper_is_for_owners_and_mods_only(make_user, make_room, fake_ai, api_client) -> None:
    fake_ai(GOOD_SUGGESTION)
    member = make_user()
    room = make_room(members=(member,))

    response = ask_helper(api_client(member), room)

    assert response.status_code == 403
    assert response.json()["code"] == "not_room_mod"


def test_helper_stops_at_the_daily_limit(make_room, fake_ai, api_client) -> None:
    fake_ai(GOOD_SUGGESTION)
    change_settings(ai_helper_daily_limit=2)
    room = make_room()
    client = api_client(owner_of(room))

    responses = [ask_helper(client, room) for _ in range(3)]

    assert [response.status_code for response in responses] == [200, 200, 429]
    assert responses[2].json()["code"] == "ai_daily_limit_reached"
    assert AIUsage.objects.get(feature="prediction_helper").count == 2


def test_helper_refuses_ideas_the_ai_will_not_write(make_room, fake_ai, api_client) -> None:
    fake_ai({"question": "", "answers": [], "rules": ""})
    room = make_room()

    response = ask_helper(api_client(owner_of(room)), room, idea="something against the rules")

    assert response.status_code == 400
    assert response.json()["code"] == "ai_idea_not_allowed"


def test_helper_says_when_the_ai_is_down(make_room, fake_ai, api_client) -> None:
    fake_ai(AIUnavailableError("timeout"))
    room = make_room()

    response = ask_helper(api_client(owner_of(room)), room)

    assert response.status_code == 503
    assert response.json()["code"] == "ai_unavailable"


def test_helper_can_be_switched_off_by_an_admin(make_room, fake_ai, api_client) -> None:
    calls = fake_ai(GOOD_SUGGESTION)
    change_settings(ai_features_enabled=False)
    room = make_room()

    response = ask_helper(api_client(owner_of(room)), room)

    assert response.status_code == 503
    assert response.json()["code"] == "ai_disabled"
    assert calls == []


# --- Text moderation --------------------------------------------------------


def test_flagged_public_room_names_are_refused(make_user, fake_ai) -> None:
    fake_ai({"verdict": "flagged", "reason": "insult"})
    owner = make_user()

    with pytest.raises(ContentFlaggedError):
        room_services.create_room(owner=owner, name="Rude name", visibility="public", member_limit=10)

    assert not Room.objects.exists()


def test_private_room_names_are_not_sent_to_the_ai(make_user, fake_ai, make_room) -> None:
    calls = fake_ai({"verdict": "flagged", "reason": "insult"})

    make_room(name="Our private jokes")

    assert calls == []


def test_usernames_wait_for_review_when_the_ai_is_down(make_user, fake_ai) -> None:
    fake_ai(AIUnavailableError("timeout"))
    user = make_user()

    account_services.change_username(user=user, new_username="NewPig")

    flagged = FlaggedContent.objects.get()
    assert (flagged.kind, flagged.text, flagged.author) == ("username", "NewPig", user)
