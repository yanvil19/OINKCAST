from apps.common.errors import NotFoundError, OinkcastError


class InvalidDesignError(OinkcastError):
    code = "invalid_design"
    message = "That design isn't allowed."


class DesignNotFoundError(NotFoundError):
    code = "design_not_found"
    message = "We couldn't find that design."


class DesignAlreadyReviewedError(OinkcastError):
    status_code = 409
    code = "design_already_reviewed"
    message = "This design already has that status."


class DesignChangedError(OinkcastError):
    status_code = 409
    code = "design_changed"
    message = "The owner changed this design. Look at the new one first."
