"""
The room WebSocket: `/ws/rooms/<room_id>/` (BACKEND.md section 6, SECURITY.md section 11).

- Only logged-in members who finished the welcome step can connect.
- Receive-only for browsers in V1: picks and actions go through the normal API,
  which has the permission checks and rate limits. Messages sent by browsers
  are ignored.
- A few connections per user at once (one per open tab).

Refused connections are accepted and then closed with a 44xx code, so the
browser can tell "not allowed" apart from a network problem and stop retrying.
"""

import logging
from typing import Any

from channels.db import database_sync_to_async
from channels.generic.websocket import AsyncJsonWebsocketConsumer
from django.core.cache import cache

from apps.common import clock
from apps.realtime.broadcast import room_group_name, user_group_name
from apps.rooms.models import RoomMembership

logger = logging.getLogger(__name__)

MAX_SOCKETS_PER_USER = 5
# If a server stops without saying goodbye, its counts disappear after this long.
SOCKET_COUNT_TIMEOUT_SECONDS = 6 * 60 * 60

# Custom close codes (4000–4999 are free for apps).
CLOSE_NOT_LOGGED_IN = 4401
CLOSE_NOT_ALLOWED = 4403
CLOSE_TOO_MANY_CONNECTIONS = 4429
CLOSE_SESSION_ENDED = 4410
CLOSE_LEFT_ROOM = 4404


def socket_count_key(user_id: int) -> str:
    return f"sockets:{user_id}"


class RoomConsumer(AsyncJsonWebsocketConsumer):
    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self.holds_socket_slot = False
        self.joined_groups: list[str] = []

    async def __call__(self, scope: Any, receive: Any, send: Any) -> None:
        """
        Run the connection. `disconnect` isn't called when it crashes (e.g. Redis was away for a
        moment), so give back its slot here: a player whose slots are gone gets no live updates.
        """
        try:
            await super().__call__(scope, receive, send)
        finally:
            await self.give_everything_back()

    async def connect(self) -> None:
        self.room_id = int(self.scope["url_route"]["kwargs"]["room_id"])
        self.user = self.scope.get("user")

        await self.accept()

        if self.user is None or not self.user.is_authenticated:
            await self.close(code=CLOSE_NOT_LOGGED_IN)
            return
        if not self.user.has_finished_welcome_step or not await self.is_room_member():
            await self.close(code=CLOSE_NOT_ALLOWED)
            return
        if not await self.take_socket_slot():
            await self.close(code=CLOSE_TOO_MANY_CONNECTIONS)
            return

        for group_name in (room_group_name(self.room_id), user_group_name(self.user.pk)):
            await self.channel_layer.group_add(group_name, self.channel_name)
            self.joined_groups.append(group_name)

        await self.send_json(
            {"type": "connected", "room_id": self.room_id, "server_time": clock.now().isoformat()}
        )

    async def disconnect(self, code: int) -> None:
        await self.give_everything_back()

    async def receive(
        self, text_data: str | None = None, bytes_data: bytes | None = None, **kwargs: Any
    ) -> None:
        """Browsers can't send anything in V1 (receive-only), so messages are ignored unread."""
        return

    # --- Messages from the channel layer (see broadcast.py) -----------------

    async def room_event(self, event: dict[str, Any]) -> None:
        """Forward a room event to the browser."""
        payload = event["payload"]
        await self.send_json(payload)

        if payload.get("type") == "room_deleted":
            await self.close(code=CLOSE_LEFT_ROOM)
            return
        left_member = payload.get("member") if payload.get("type") == "member_left" else None
        if left_member is not None and left_member.get("id") == self.user.pk:
            # This user left the room in another tab: stop sending them its events.
            await self.close(code=CLOSE_LEFT_ROOM)

    async def force_disconnect(self, event: dict[str, Any]) -> None:
        """The user was banned or deleted their account."""
        await self.close(code=CLOSE_SESSION_ENDED)

    # --- Helpers ------------------------------------------------------------

    @database_sync_to_async
    def is_room_member(self) -> bool:
        return RoomMembership.objects.filter(
            room_id=self.room_id, user_id=self.user.pk, room__deleted_at__isnull=True
        ).exists()

    async def take_socket_slot(self) -> bool:
        """Count this connection. Refuses when the user already has the most allowed."""
        cache_key = socket_count_key(self.user.pk)
        await cache.aadd(cache_key, 0, timeout=SOCKET_COUNT_TIMEOUT_SECONDS)
        try:
            open_sockets = await cache.aincr(cache_key)
        except ValueError:
            # The count expired between add and incr. Start counting again.
            await cache.aset(cache_key, 1, timeout=SOCKET_COUNT_TIMEOUT_SECONDS)
            open_sockets = 1

        if open_sockets > MAX_SOCKETS_PER_USER:
            await self.give_back_socket_slot()
            logger.info("Refused a WebSocket for user %s: too many open connections.", self.user.pk)
            return False
        self.holds_socket_slot = True
        return True

    async def give_everything_back(self) -> None:
        """Leave the groups and give back the slot. Nothing happens the second time."""
        # The slot first: it's the part that would lock the player out of live updates.
        if self.holds_socket_slot:
            await self.give_back_socket_slot()
        groups_to_leave = self.joined_groups
        self.joined_groups = []
        for group_name in groups_to_leave:
            await self.channel_layer.group_discard(group_name, self.channel_name)

    async def give_back_socket_slot(self) -> None:
        self.holds_socket_slot = False
        try:
            await cache.adecr(socket_count_key(self.user.pk))
        except ValueError:
            # The count already expired, so there is nothing to give back.
            return
