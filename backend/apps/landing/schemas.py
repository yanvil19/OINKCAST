"""Response shapes for the landing page."""

from ninja import Schema


class CountryOnline(Schema):
    """How many players who shared this country are online now."""

    country: str
    players_online: int


class LandingStatsResponse(Schema):
    # Coins in every player's piggy bank (deleted accounts left out).
    total_coins: int
    # Everyone online now, with or without a country.
    players_online: int
    # Only the countries with someone online, sorted by code.
    countries: list[CountryOnline]
