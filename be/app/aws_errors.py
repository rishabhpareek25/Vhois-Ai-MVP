"""Map boto3 ClientError to HTTP-friendly messages (no secrets)."""

from botocore.exceptions import ClientError
from fastapi import HTTPException


def raise_http_for_client_error(exc: ClientError, *, context: str) -> None:
    code = exc.response.get("Error", {}).get("Code", "Unknown")
    message = exc.response.get("Error", {}).get("Message", str(exc))

    if code in ("AccessDeniedException", "AccessDenied"):
        raise HTTPException(
            status_code=503,
            detail=(
                f"AWS permission denied during {context}. "
                f"The IAM user needs access for this action. "
                f"Service error: {code}. "
                "See be/docs/IAM_POLICY.md for required permissions."
            ),
        ) from exc

    if code == "ResourceNotFoundException":
        raise HTTPException(
            status_code=503,
            detail=(
                f"AWS resource not found during {context}. "
                f"Check DYNAMODB_TABLE exists in the correct region. ({code})"
            ),
        ) from exc

    raise HTTPException(
        status_code=502,
        detail=f"AWS error during {context}: {code}",
    ) from exc
