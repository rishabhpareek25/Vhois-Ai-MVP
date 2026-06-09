"""Apply S3 bucket CORS so browser PUT uploads from the frontend work."""

import logging

from botocore.exceptions import ClientError

from app.aws_client import s3_client
from app.config import get_settings

logger = logging.getLogger(__name__)


def build_cors_origins() -> list[str]:
    settings = get_settings()
    origins = list(settings.cors_origins)
    extra = settings.s3_cors_origins_extra
    for o in extra:
        o = o.strip().rstrip("/")
        if o and o not in origins:
            origins.append(o)
    return origins


def ensure_bucket_cors() -> None:
    settings = get_settings()
    origins = build_cors_origins()
    if not origins:
        logger.warning("No CORS origins configured; skipping S3 bucket CORS setup")
        return

    client = s3_client()
    cors_rules = [
        {
            "AllowedHeaders": ["*"],
            "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
            "AllowedOrigins": origins,
            "ExposeHeaders": ["ETag", "x-amz-request-id"],
            "MaxAgeSeconds": 3600,
        }
    ]
    try:
        client.put_bucket_cors(
            Bucket=settings.s3_bucket,
            CORSConfiguration={"CORSRules": cors_rules},
        )
        logger.info(
            "S3 bucket %s CORS updated for origins: %s",
            settings.s3_bucket,
            ", ".join(origins),
        )
    except ClientError as exc:
        code = exc.response.get("Error", {}).get("Code", "")
        logger.error(
            "Failed to set S3 CORS on %s (%s). "
            "Add s3:PutBucketCORS to IAM or configure CORS in S3 console. "
            "See be/docs/S3_CORS.md",
            settings.s3_bucket,
            code,
        )
        raise
