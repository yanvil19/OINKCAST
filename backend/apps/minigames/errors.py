from apps.common.errors import NotFoundError, OinkcastError


class MinigameNotFoundError(NotFoundError):
    code = "minigame_not_found"
    message = "We couldn't find that minigame."


class InvalidMinigameError(OinkcastError):
    code = "invalid_minigame"
    message = "Please check the minigame settings."


class MinigameRoundNotFoundError(NotFoundError):
    code = "minigame_round_not_found"
    message = "We couldn't find that minigame."


class MinigameNotPlayedError(OinkcastError):
    status_code = 409
    code = "minigame_not_played"
    message = "This minigame hasn't been played yet."
