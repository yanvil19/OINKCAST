from apps.common.errors import NotFoundError, OinkcastError


class AlreadyReportedError(OinkcastError):
    status_code = 409
    code = "already_reported"
    message = "You already reported this. Thanks, an admin will take a look!"


class NothingToReportError(OinkcastError):
    code = "nothing_to_report"
    message = "This is the default design, so there's nothing to report."


class MemberNotFoundError(NotFoundError):
    code = "member_not_found"
    message = "We couldn't find that player in this room."


class AlreadyReviewedError(OinkcastError):
    status_code = 409
    code = "already_reviewed"
    message = "This was already reviewed."
