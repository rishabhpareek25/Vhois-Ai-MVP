"""Shared boto3 session for S3, DynamoDB, and Bedrock."""

from functools import lru_cache

import boto3
from boto3 import Session

from app.config import get_settings


@lru_cache
def get_boto_session() -> Session:
    settings = get_settings()
    kwargs: dict = {"region_name": settings.aws_region}
    if settings.aws_access_key_id and settings.aws_secret_access_key:
        kwargs["aws_access_key_id"] = settings.aws_access_key_id
        kwargs["aws_secret_access_key"] = settings.aws_secret_access_key
        if settings.aws_session_token:
            kwargs["aws_session_token"] = settings.aws_session_token
    return boto3.Session(**kwargs)


def s3_client():
    settings = get_settings()
    region = settings.aws_region
    return get_boto_session().client(
        "s3",
        region_name=region,
        endpoint_url=f"https://s3.{region}.amazonaws.com",
    )


def dynamodb_client():
    return get_boto_session().client("dynamodb", region_name=get_settings().aws_region)


def dynamodb_resource():
    return get_boto_session().resource(
        "dynamodb", region_name=get_settings().aws_region
    )


def bedrock_runtime_client():
    settings = get_settings()
    return get_boto_session().client(
        "bedrock-runtime", region_name=settings.bedrock_region
    )
