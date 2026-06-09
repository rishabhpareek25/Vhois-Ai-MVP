"""Runtime cache for the first Bedrock model that successfully invokes."""

_active_model_id: str | None = None


def get_active_model_id() -> str | None:
    return _active_model_id


def set_active_model_id(model_id: str) -> None:
    global _active_model_id
    _active_model_id = model_id
