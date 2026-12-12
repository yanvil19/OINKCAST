"""Advance unattended Pig Fart turns while the ASGI service is running."""

import asyncio
import logging
from contextlib import suppress
from datetime import datetime
from typing import Any

from channels.db import database_sync_to_async
from django.db import DatabaseError

from apps.common import clock
from apps.minigames.pig_fart.game import PIG_FART_KEY
from apps.minigames.pig_fart.turns import AUTOMATIC_TAP_INTERVAL
from apps.minigames.services import play_round, rounds_due_to_play

logger = logging.getLogger(__name__)


def advance_pig_fart_rounds() -> None:
    """Find due taps cheaply. The prediction lock checks each deadline again."""
    now = clock.now()
    rounds = rounds_due_to_play().filter(game=PIG_FART_KEY)
    for round_id, seed, next_tap in rounds.values_list("id", "seed", "outcome__turn__next_automatic_tap_at"):
        if not seed or (next_tap and datetime.fromisoformat(next_tap) <= now):
            play_round(round_id)


async def run_automatic_taps() -> None:
    """Wait between passes, and retry transient database errors on the next pass."""
    advance_rounds = database_sync_to_async(advance_pig_fart_rounds)
    while True:
        try:
            await advance_rounds()
        except DatabaseError:
            logger.exception("Could not advance Pig Fart rounds")
        await asyncio.sleep(AUTOMATIC_TAP_INTERVAL.total_seconds())


async def pig_fart_lifespan(scope: dict[str, Any], receive: Any, send: Any) -> None:
    """Keep automatic turns running for the life of the web service."""
    await receive()
    ticker = asyncio.create_task(run_automatic_taps())
    await send({"type": "lifespan.startup.complete"})
    try:
        await receive()
    finally:
        ticker.cancel()
        with suppress(asyncio.CancelledError):
            await ticker
    await send({"type": "lifespan.shutdown.complete"})
