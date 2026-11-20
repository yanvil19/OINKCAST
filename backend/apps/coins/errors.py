from apps.common.errors import NotFoundError, OinkcastError


class InvalidCoinDesignError(OinkcastError):
    code = "invalid_coin_design"
    message = "That coin design isn't allowed."


class CoinDesignNotFoundError(NotFoundError):
    code = "coin_design_not_found"
    message = "We couldn't find that coin design."


class CoinDesignAlreadyReviewedError(OinkcastError):
    status_code = 409
    code = "coin_design_already_reviewed"
    message = "This coin design already has that status."
