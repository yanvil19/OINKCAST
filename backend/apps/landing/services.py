"""
The landing page's live numbers (BACKEND.md section 4, "Landing"): the coins in every piggy
bank, and the players online now by country for the world map.
"""

from typing import Any

from django.core.cache import cache

from apps.accounts import services as account_services
from apps.piggybank import services as piggybank_services

LANDING_STATS_CACHE_KEY = "landing:stats"
# The landing page asks every 10 seconds. With the numbers kept this long, the database counts
# them once per 10 seconds, however many visitors are watching.
LANDING_STATS_CACHE_SECONDS = 10


def get_landing_stats() -> dict[str, Any]:
    """The total coins and who's online by country, at most 10 seconds old."""
    cached_stats = cache.get(LANDING_STATS_CACHE_KEY)
    if cached_stats is not None:
        return cached_stats

    online_players = account_services.count_online_players()
    countries = [
        {"country": country, "players_online": player_count}
        for country, player_count in online_players.by_country.items()
    ]
    stats = {
        "total_coins": piggybank_services.total_coins_in_piggy_banks(),
        "players_online": online_players.total,
        "countries": countries,
    }
    cache.set(LANDING_STATS_CACHE_KEY, stats, LANDING_STATS_CACHE_SECONDS)
    return stats
