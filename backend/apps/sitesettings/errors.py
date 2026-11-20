from apps.common.errors import OinkcastError


class InvalidSettingError(OinkcastError):
    code = "invalid_setting"
    message = "That setting value isn't allowed."

    def __init__(self, message: str, *, field_name: str):
        super().__init__(message, details={"field": field_name})
