"""Request and response shapes for the AI prediction helper."""

from ninja import Field, Schema

IDEA_MAX_LENGTH = 300


class PredictionHelperRequest(Schema):
    room_id: int
    idea: str = Field(..., min_length=3, max_length=IDEA_MAX_LENGTH)


class PredictionHelperResponse(Schema):
    """Only a suggestion: the user edits it and submits it like normal input."""

    question: str
    answers: list[str]
    rules: str
    uses_left: int
