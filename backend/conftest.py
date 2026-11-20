"""
Shared test fixtures: factories for users, rooms and predictions, logged-in API
clients, and a fake AI.

The test database is SQLite unless TEST_DATABASE_URL points at PostgreSQL.
Tests marked `postgres` (two requests at the same time) only run on PostgreSQL,
because SQLite ignores row locks.
"""

import itertools
import threading
import time
from collections.abc import Callable, Iterator
from datetime import timedelta
from typing import Any

import pytest
from allauth.account.authentication import AUTHENTICATION_METHODS_SESSION_KEY
from allauth.account.models import EmailAddress
from allauth.mfa.models import Authenticator
from django.conf import settings
from django.core.cache import cache
from django.db import close_old_connections
from django.test import Client

from apps.accounts.models import User
from apps.common import clock
from apps.piggybank.models import PiggyBank
from apps.predictions import services as prediction_services
from apps.predictions.models import Prediction
from apps.rooms import services as room_services
from apps.rooms.models import Room
from apps.sitesettings.services import clear_system_settings_cache, get_system_settings

# allauth keeps the id of the user its login records belong to under this key.
AUTHENTICATION_RECORDS_USER_SESSION_KEY = "account_authentication_methods_user"
TEST_PASSWORD = "pink-piggy-password-42"
STARTING_COINS = 1_000


def pytest_collection_modifyitems(config: pytest.Config, items: list[pytest.Item]) -> None:
    """Skip the two-requests-at-once tests unless the tests run on PostgreSQL."""
    if settings.DATABASES["default"]["ENGINE"].endswith("postgresql"):
        return
    skip_without_postgres = pytest.mark.skip(reason="Needs PostgreSQL row locks (set TEST_DATABASE_URL).")
    for item in items:
        if "postgres" in item.keywords:
            item.add_marker(skip_without_postgres)


@pytest.fixture(autouse=True)
def empty_cache() -> Iterator[None]:
    """The in-memory cache outlives a test, so rate limits and settings must start fresh."""
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def make_user(db: Any) -> Callable[..., User]:
    """Create a user with a verified email, who finished the welcome step and has coins."""
    user_numbers = itertools.count(1)

    def create_user(
        *,
        username: str | None = None,
        coins: int = STARTING_COINS,
        finished_welcome_step: bool = True,
        account_age_days: int = 30,
        is_staff: bool = False,
        is_superuser: bool = False,
    ) -> User:
        username = username or f"player{next(user_numbers)}"
        user = User.objects.create_user(
            username=username,
            email=f"{username}@example.com",
            password=TEST_PASSWORD,
            is_staff=is_staff,
            is_superuser=is_superuser,
        )
        EmailAddress.objects.create(user=user, email=user.email, verified=True, primary=True)

        current_time = clock.now()
        user.date_joined = current_time - timedelta(days=account_age_days)
        if finished_welcome_step:
            user.age_confirmed_at = current_time
            user.terms_accepted_at = current_time
            user.terms_version = settings.TERMS_VERSION
        user.save()

        PiggyBank.objects.filter(user=user).update(balance=coins)
        return user

    return create_user


@pytest.fixture
def make_room(make_user: Callable[..., User]) -> Callable[..., Room]:
    """Create a room with an owner, members and mods."""

    def create_room(
        *,
        owner: User | None = None,
        members: tuple[User, ...] = (),
        mods: tuple[User, ...] = (),
        visibility: str = Room.Visibility.PRIVATE,
        member_limit: int = 30,
        name: str = "Snack Club",
    ) -> Room:
        owner = owner or make_user()
        room = room_services.create_room(
            owner=owner, name=name, visibility=visibility, member_limit=member_limit
        )
        for member in (*members, *mods):
            room_services.add_member(user=member, room_id=room.pk)
        for mod in mods:
            room_services.set_mod(owner=owner, room_id=room.pk, member_user_id=mod.pk, make_mod=True)
        room.refresh_from_db()
        return room

    return create_room


@pytest.fixture
def make_prediction() -> Callable[..., Prediction]:
    """Create a prediction in a room, made by the room owner unless `created_by` is given."""

    def create_prediction(
        *,
        room: Room,
        created_by: User | None = None,
        answers: tuple[str, ...] = ("Yes", "No"),
        timer_seconds: int = 3_600,
        question: str = "Will it rain tomorrow?",
    ) -> Prediction:
        creator = created_by or room.memberships.get(role="owner").user
        return prediction_services.create_prediction(
            user=creator,
            room_id=room.pk,
            question=question,
            answers=list(answers),
            rules="",
            timer_seconds=timer_seconds,
        )

    return create_prediction


def answer_ids(prediction: Prediction) -> list[int]:
    """The prediction's answer ids in display order."""
    return list(prediction.answers.order_by("order").values_list("id", flat=True))


@pytest.fixture
def api_client() -> Callable[..., Client]:
    """A test client logged in as `user` (logged out when `user` is None)."""

    def create_client(user: User | None = None) -> Client:
        client = Client()
        if user is not None:
            client.force_login(user)
            save_login_records(client, user, methods=["password"])
        return client

    return create_client


@pytest.fixture
def admin_client() -> Callable[..., Client]:
    """A test client for an admin with 2FA set up, whose session logged in with it."""

    def create_admin_client(admin: User) -> Client:
        Authenticator.objects.get_or_create(
            user=admin, type=Authenticator.Type.TOTP, defaults={"data": {"secret": "test"}}
        )
        client = Client()
        client.force_login(admin)
        save_login_records(client, admin, methods=["password", "mfa"])
        return client

    return create_admin_client


def save_login_records(client: Client, user: User, *, methods: list[str], seconds_ago: int = 0) -> None:
    """Write the login records allauth keeps in the session (one per login step)."""
    session = client.session
    login_time = time.time() - seconds_ago
    session[AUTHENTICATION_RECORDS_USER_SESSION_KEY] = str(user.pk)
    session[AUTHENTICATION_METHODS_SESSION_KEY] = [{"method": method, "at": login_time} for method in methods]
    session.save()


@pytest.fixture
def fake_ai(settings: Any, monkeypatch: pytest.MonkeyPatch) -> Callable[[dict[str, Any] | Exception], list]:
    """
    Turn AI on with a fake answer. Call it with the JSON the "AI" should return,
    or with an exception to raise. Returns the list of calls it received.
    """
    from apps.ai import client as ai_client

    settings.AI_API_KEY = "test-key"
    calls: list[dict[str, Any]] = []

    def set_answer(answer: dict[str, Any] | Exception) -> list[dict[str, Any]]:
        def fake_ask_for_json(**kwargs: Any) -> dict[str, Any]:
            calls.append(kwargs)
            if isinstance(answer, Exception):
                raise answer
            return answer

        monkeypatch.setattr(ai_client, "ask_for_json", fake_ask_for_json)
        return calls

    return set_answer


# --- Plain helpers (import them with `from conftest import ...`) ------------


def balance_of(user: User) -> int:
    return PiggyBank.objects.get(user=user).balance


def make_pick(user: User, prediction: Prediction, answer_index: int, amount: int) -> Any:
    return prediction_services.make_pick(
        user=user,
        prediction_id=prediction.pk,
        answer_id=answer_ids(prediction)[answer_index],
        amount=amount,
    )


def owner_of(room: Room) -> User:
    return room.memberships.get(role="owner").user


def move_lock_time_to_the_past(prediction: Prediction, *, days: int = 0, seconds: int = 1) -> None:
    locks_at = clock.now() - timedelta(days=days, seconds=seconds)
    Prediction.objects.filter(pk=prediction.pk).update(locks_at=locks_at)


def change_settings(**new_values: Any) -> None:
    """Change system settings for one test (the cache is cleared after every test)."""
    system_settings = get_system_settings()
    for field_name, value in new_values.items():
        setattr(system_settings, field_name, value)
    system_settings.save()
    clear_system_settings_cache()


def run_at_the_same_time(actions: list[Callable[[], Any]]) -> list[Any]:
    """Start every action at once in its own thread. Returns each result or raised error."""
    start_together = threading.Barrier(len(actions))
    results: list[Any] = [None] * len(actions)

    def run(action_index: int) -> None:
        start_together.wait()
        try:
            results[action_index] = actions[action_index]()
        except Exception as error:
            results[action_index] = error
        finally:
            close_old_connections()

    threads = [threading.Thread(target=run, args=(index,)) for index in range(len(actions))]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    return results
