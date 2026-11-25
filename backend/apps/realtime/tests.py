"""
WebSocket tests: who may connect, and live room events (BACKEND.md section 6).

pytest-asyncio isn't used: each test runs its async steps with async_to_sync.
The consumer reads the database from other threads, so these tests use real
transactions (`transaction=True`).
"""

from collections.abc import Callable, Coroutine, Iterator
from typing import Any

import pytest
from asgiref.sync import async_to_sync, sync_to_async
from channels.layers import channel_layers, get_channel_layer
from channels.testing import WebsocketCommunicator
from channels_redis.core import RedisChannelLayer
from channels_redis.utils import create_pool
from django.conf import settings
from django.test import Client

from apps.adminpanel import services as admin_services
from apps.realtime.broadcast import room_group_name
from apps.realtime.consumers import (
    CLOSE_LEFT_ROOM,
    CLOSE_NOT_ALLOWED,
    CLOSE_NOT_LOGGED_IN,
    CLOSE_SESSION_ENDED,
    CLOSE_TOO_MANY_CONNECTIONS,
    MAX_SOCKETS_PER_USER,
    RoomConsumer,
)
from apps.rooms import services as room_services
from config.asgi import application
from conftest import make_pick, owner_of

pytestmark = pytest.mark.django_db(transaction=True)

EVENT_TIMEOUT_SECONDS = 3


@pytest.fixture(autouse=True)
def fresh_channel_layer() -> Iterator[None]:
    """The in-memory channel layer belongs to one event loop, so start each test with a new one."""
    channel_layers.backends = {}
    yield
    channel_layers.backends = {}


def browser_headers(user: Any = None, *, origin: str = settings.FRONTEND_URL) -> list[tuple[bytes, bytes]]:
    """The headers a browser sends: its origin, and the session cookie when logged in.
    Call this outside async code (logging in uses the database)."""
    headers = [(b"origin", origin.encode())]
    if user is not None:
        client = Client()
        client.force_login(user)
        session_key = client.cookies[settings.SESSION_COOKIE_NAME].value
        headers.append((b"cookie", f"{settings.SESSION_COOKIE_NAME}={session_key}".encode()))
    return headers


def room_socket(room_id: int, headers: list[tuple[bytes, bytes]]) -> WebsocketCommunicator:
    return WebsocketCommunicator(application, f"/ws/rooms/{room_id}/", headers=headers)


def run(scenario: Callable[[], Coroutine[Any, Any, Any]]) -> Any:
    return async_to_sync(scenario)()


def refused_close_code(room_id: int, headers: list[tuple[bytes, bytes]]) -> int:
    async def scenario() -> int:
        return await close_code_after_accept(room_socket(room_id, headers))

    return run(scenario)


async def close_code_after_accept(socket: WebsocketCommunicator) -> int:
    """Refused sockets are accepted first, then closed with a 44xx code."""
    connected, _subprotocol = await socket.connect()
    assert connected
    message = await socket.receive_output(timeout=EVENT_TIMEOUT_SECONDS)
    assert message["type"] == "websocket.close"
    return message["code"]


# --- Who may connect --------------------------------------------------------


def test_logged_out_visitors_are_refused(make_room) -> None:
    room = make_room()

    close_code = refused_close_code(room.pk, browser_headers())

    assert close_code == CLOSE_NOT_LOGGED_IN


def test_non_members_are_refused(make_user, make_room) -> None:
    outsider = make_user()
    room = make_room()

    close_code = refused_close_code(room.pk, browser_headers(outsider))

    assert close_code == CLOSE_NOT_ALLOWED


def test_non_members_are_refused_even_for_public_rooms(make_user, make_room) -> None:
    outsider = make_user()
    room = make_room(visibility="public")

    close_code = refused_close_code(room.pk, browser_headers(outsider))

    assert close_code == CLOSE_NOT_ALLOWED


def test_users_who_have_not_finished_the_welcome_step_are_refused(make_user, make_room) -> None:
    new_user = make_user(finished_welcome_step=False)
    room = make_room(members=(new_user,))

    close_code = refused_close_code(room.pk, browser_headers(new_user))

    assert close_code == CLOSE_NOT_ALLOWED


def test_other_origins_are_refused(make_user, make_room) -> None:
    member = make_user()
    room = make_room(members=(member,))
    headers = browser_headers(member, origin="https://evil.example.com")

    async def scenario() -> bool:
        socket = room_socket(room.pk, headers)
        connected, _subprotocol = await socket.connect()
        return connected

    assert run(scenario) is False


def test_too_many_sockets_for_one_user_are_refused(make_user, make_room) -> None:
    member = make_user()
    room = make_room(members=(member,))
    headers = browser_headers(member)

    async def scenario() -> int:
        open_sockets = []
        for _ in range(MAX_SOCKETS_PER_USER):
            socket = room_socket(room.pk, headers)
            connected, _subprotocol = await socket.connect()
            assert connected
            assert (await socket.receive_json_from())["type"] == "connected"
            open_sockets.append(socket)
        close_code = await close_code_after_accept(room_socket(room.pk, headers))
        for socket in open_sockets:
            await socket.disconnect()
        return close_code

    assert run(scenario) == CLOSE_TOO_MANY_CONNECTIONS


def test_crashed_connections_give_their_slot_back(make_user, make_room, monkeypatch) -> None:
    member = make_user()
    room = make_room(members=(member,))
    headers = browser_headers(member)

    async def crash(consumer: RoomConsumer, event: dict[str, Any]) -> None:
        raise ConnectionError("Redis was away for a moment")

    monkeypatch.setattr(RoomConsumer, "room_event", crash)

    async def scenario() -> None:
        for _ in range(MAX_SOCKETS_PER_USER):
            socket = room_socket(room.pk, headers)
            await socket.connect()
            await socket.receive_json_from()
            await get_channel_layer().group_send(
                room_group_name(room.pk), {"type": "room.event", "payload": {}}
            )
            with pytest.raises(ConnectionError):
                await socket.wait(timeout=EVENT_TIMEOUT_SECONDS)

        next_socket = room_socket(room.pk, headers)
        await next_socket.connect()
        first_message = await next_socket.receive_json_from()
        await next_socket.disconnect()
        assert first_message["type"] == "connected"

    run(scenario)


def test_redis_may_wait_longer_than_the_channel_layer_asks_it_to() -> None:
    """
    The channel layer lets Redis wait `brpop_timeout` seconds for the next update. If redis-py
    gave up first, every connection in a quiet room would crash (it did, with redis-py 8).
    """
    layer = RedisChannelLayer(
        hosts=[
            {
                "address": "redis://redis.example.com:6379/0",
                "socket_timeout": settings.REDIS_CHANNEL_TIMEOUT_SECONDS,
            }
        ]
    )

    seconds_until_redis_py_gives_up = create_pool(layer.hosts[0]).connection_kwargs["socket_timeout"]

    assert seconds_until_redis_py_gives_up > layer.brpop_timeout


# --- Live events ------------------------------------------------------------


def test_members_get_live_pick_updates(make_user, make_room, make_prediction) -> None:
    member, watcher = make_user(), make_user()
    room = make_room(members=(member, watcher))
    prediction = make_prediction(room=room)
    headers = browser_headers(watcher)

    async def scenario() -> dict[str, Any]:
        socket = room_socket(room.pk, headers)
        connected, _subprotocol = await socket.connect()
        assert connected
        hello = await socket.receive_json_from()
        assert hello["type"] == "connected"
        assert hello["room_id"] == room.pk

        await sync_to_async(make_pick)(member, prediction, 0, 25)
        event = await socket.receive_json_from(timeout=EVENT_TIMEOUT_SECONDS)
        await socket.disconnect()
        return event

    event = run(scenario)

    assert event["type"] == "pick_made"
    assert event["prediction_id"] == prediction.pk
    first_answer = next(answer for answer in event["answers"] if answer["total_coins"] > 0)
    assert first_answer == {"id": first_answer["id"], "total_coins": 25, "picker_count": 1}
    # Events never carry private data like balances or emails.
    assert "balance" not in str(event)
    assert "@" not in str(event)


def test_messages_from_browsers_are_ignored(make_user, make_room) -> None:
    member = make_user()
    room = make_room(members=(member,))
    headers = browser_headers(member)

    async def scenario() -> bool:
        socket = room_socket(room.pk, headers)
        await socket.connect()
        await socket.receive_json_from()
        await socket.send_json_to({"type": "pick_made", "amount": 1_000_000})
        nothing_came_back = await socket.receive_nothing(timeout=0.3)
        await socket.disconnect()
        return nothing_came_back

    assert run(scenario) is True


def test_deleting_the_room_closes_its_sockets(make_user, make_room) -> None:
    member = make_user()
    room = make_room(members=(member,))
    owner = owner_of(room)
    headers = browser_headers(member)

    async def scenario() -> tuple[dict[str, Any], dict[str, Any]]:
        socket = room_socket(room.pk, headers)
        await socket.connect()
        await socket.receive_json_from()
        await sync_to_async(room_services.delete_room_as_owner)(user=owner, room_id=room.pk)
        event = await socket.receive_json_from(timeout=EVENT_TIMEOUT_SECONDS)
        close_message = await socket.receive_output(timeout=EVENT_TIMEOUT_SECONDS)
        return event, close_message

    event, close_message = run(scenario)

    assert event["type"] == "room_deleted"
    assert close_message == {"type": "websocket.close", "code": CLOSE_LEFT_ROOM}


def test_banning_a_user_closes_their_sockets(make_user, make_room) -> None:
    member = make_user()
    admin = make_user(is_staff=True)
    room = make_room(members=(member,))
    headers = browser_headers(member)

    async def scenario() -> dict[str, Any]:
        socket = room_socket(room.pk, headers)
        await socket.connect()
        await socket.receive_json_from()
        await sync_to_async(admin_services.ban_user)(admin=admin, user_id=member.pk, reason="Spam")
        return await socket.receive_output(timeout=EVENT_TIMEOUT_SECONDS)

    close_message = run(scenario)

    assert close_message == {"type": "websocket.close", "code": CLOSE_SESSION_ENDED}
