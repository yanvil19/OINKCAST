"""Tests for the landing page's live numbers and the "I'm here" heartbeat."""

from datetime import timedelta

from apps.accounts.models import User
from apps.common import clock
from conftest import STARTING_COINS


def make_online(user: User, *, country: str = "", seconds_ago: int = 10) -> User:
    """Give the user a country and a last active time, as the heartbeat would."""
    user.country = country
    user.last_active_at = clock.now() - timedelta(seconds=seconds_ago)
    user.save(update_fields=["country", "last_active_at"])
    return user


def test_landing_stats_need_no_login(api_client, db) -> None:
    response = api_client().get("/api/landing")

    assert response.status_code == 200
    assert response.json() == {"total_coins": 0, "players_online": 0, "countries": []}


def test_landing_stats_add_up_the_coins_in_every_piggy_bank(make_user, api_client) -> None:
    make_user(coins=150)
    make_user(coins=50)
    deleted_user = make_user(coins=999)
    deleted_user.deleted_at = clock.now()
    deleted_user.save(update_fields=["deleted_at"])

    response = api_client().get("/api/landing")

    assert response.json()["total_coins"] == 200


def test_landing_stats_count_players_online_by_country(make_user, api_client) -> None:
    make_online(make_user(), country="PH", seconds_ago=10)
    make_online(make_user(), country="PH", seconds_ago=100)
    make_online(make_user(), country="JP", seconds_ago=30)
    make_online(make_user(), country="", seconds_ago=5)
    # Seen 3 minutes ago: not online anymore.
    make_online(make_user(), country="US", seconds_ago=180)

    response = api_client().get("/api/landing")

    assert response.json()["players_online"] == 4
    assert response.json()["countries"] == [
        {"country": "JP", "players_online": 1},
        {"country": "PH", "players_online": 2},
    ]


def test_landing_stats_leave_out_deleted_and_banned_accounts(make_user, api_client) -> None:
    banned_user = make_online(make_user(), country="PH")
    banned_user.is_active = False
    banned_user.save(update_fields=["is_active"])

    response = api_client().get("/api/landing")

    assert response.json()["players_online"] == 0


def test_landing_stats_are_counted_once_per_ten_seconds(make_user, api_client) -> None:
    make_user(coins=STARTING_COINS)
    client = api_client()
    first_response = client.get("/api/landing")

    make_user(coins=STARTING_COINS)
    second_response = client.get("/api/landing")

    assert first_response.json()["total_coins"] == STARTING_COINS
    assert second_response.json()["total_coins"] == STARTING_COINS


def test_presence_heartbeat_puts_the_player_on_the_map(make_user, api_client) -> None:
    player = make_user()
    player.country = "PH"
    player.save(update_fields=["country"])
    client = api_client(player)

    heartbeat_response = client.post("/api/me/presence")
    stats_response = api_client().get("/api/landing")

    assert heartbeat_response.status_code == 200
    assert stats_response.json()["countries"] == [{"country": "PH", "players_online": 1}]


def test_presence_heartbeat_needs_a_login(api_client, db) -> None:
    response = api_client().post("/api/me/presence")

    assert response.status_code == 401


def test_last_active_time_is_saved_at_most_once_a_minute(make_user, api_client) -> None:
    player = make_online(make_user(), seconds_ago=30)
    saved_time = player.last_active_at
    client = api_client(player)

    client.post("/api/me/presence")

    player.refresh_from_db()
    assert player.last_active_at == saved_time
