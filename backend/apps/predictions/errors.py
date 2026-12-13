from apps.common.errors import NotFoundError, OinkcastError


class PredictionNotFoundError(NotFoundError):
    code = "prediction_not_found"
    message = "We couldn't find that prediction."


class InvalidPredictionError(OinkcastError):
    code = "invalid_prediction"
    message = "Please check the question, answers and timer."


class PredictionNotOpenError(OinkcastError):
    status_code = 409
    code = "prediction_not_open"
    message = "This prediction is already finished."


class PredictionLockedError(OinkcastError):
    status_code = 409
    code = "prediction_locked"
    message = "Too late! This prediction has already started."


class PredictionAlreadyFinishedError(OinkcastError):
    status_code = 409
    code = "prediction_already_finished"
    message = "This prediction already has a result or was cancelled."


class ResultFromMinigameError(OinkcastError):
    status_code = 409
    code = "result_from_minigame"
    message = "The minigame decides this result, so it can't be given by hand."


class InvalidAnswerError(OinkcastError):
    code = "invalid_answer"
    message = "That answer isn't part of this prediction."


class AlreadyPickedOtherAnswerError(OinkcastError):
    status_code = 409
    code = "already_picked_other_answer"
    message = "You already picked another answer. You can only add coins to that one."


class PickLimitReachedError(OinkcastError):
    code = "pick_limit_reached"
    message = "That's more coins than one prediction allows."


class InvalidPickAmountError(OinkcastError):
    code = "invalid_pick_amount"
    message = "Pick at least 1 coin."
