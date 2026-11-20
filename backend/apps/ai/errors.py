from apps.common.errors import OinkcastError


class AIDisabledError(OinkcastError):
    status_code = 503
    code = "ai_disabled"
    message = "The AI helper is switched off right now. You can still write it by hand!"


class AIHelperUnavailableError(OinkcastError):
    status_code = 503
    code = "ai_unavailable"
    message = "Piggy's helper isn't answering right now. You can still write it by hand!"


class AIDailyLimitError(OinkcastError):
    status_code = 429
    code = "ai_daily_limit_reached"
    message = "You've used all your AI helps for today. Try again tomorrow! ✨"


class AIIdeaNotAllowedError(OinkcastError):
    code = "ai_idea_not_allowed"
    message = "Piggy can't help with that idea. Try something else?"
