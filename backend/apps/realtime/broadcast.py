"""
Sending live updates to rooms (BACKEND.md section 6).

Services call these helpers inside their database transaction. The event only
goes out after the transaction commits, so nobody sees changes that were rolled
back. A failed send (e.g. Redis restarting) is logged and doesn't undo the
saved change: the browser re-fetches the room when it reconnects.

Events never include emails, balances or other private data.
"""

import json
import logging
from typing import Any

from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from django.core.serializers.json import DjangoJSONEncoder
from django.db import transaction

from apps.common import clock

logger = logging.getLogger(__name__)


def room_group_name(room_id: int) -> str:
    return f"room_{room_id}"


def user_group_name(user_id: int) -> str:
    return f"user_{user_id}"


def make_json_safe(data: dict[str, Any]) -> dict[str, Any]:
    """Turn dates and other values into plain JSON types (the channel layer needs them)."""
    return json.loads(json.dumps(data, cls=DjangoJSONEncoder))


def send_room_event_after_commit(room_id: int, event_type: str, data: dict[str, Any]) -> None:
    """Send `event_type` with `data` to everyone watching the room, once the transaction commits."""

    def send() -> None:
        payload = make_json_safe({"type": event_type, "server_time": clock.now(), **data})
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            room_group_name(room_id),
            {"type": "room.event", "payload": payload},
        )

    transaction.on_commit(send, robust=True)


def disconnect_user_after_commit(user_id: int) -> None:
    """Close every open WebSocket of a banned or deleted user, once the transaction commits."""

    def send() -> None:
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(user_group_name(user_id), {"type": "force.disconnect"})

    transaction.on_commit(send, robust=True)
