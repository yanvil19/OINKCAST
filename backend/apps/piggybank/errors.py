from apps.common.errors import OinkcastError


class NotEnoughCoinsError(OinkcastError):
    code = "not_enough_coins"
    message = "You don't have enough coins."


class GiftNotReadyError(OinkcastError):
    status_code = 409
    code = "gift_not_ready"
    message = "Your gift box isn't ready yet. Come back soon! 🎁"


class InvalidCoinAdjustmentError(OinkcastError):
    code = "invalid_coin_adjustment"
    message = "That coin adjustment isn't allowed."
