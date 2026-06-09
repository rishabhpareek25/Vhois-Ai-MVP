"""Create DynamoDB jobs table + userId GSI for per-user queries."""

import logging

from botocore.exceptions import ClientError

from app.aws_client import get_boto_session
from app.config import get_settings

logger = logging.getLogger(__name__)

GSI_NAME = "userId-index"


def ensure_jobs_table() -> None:
    settings = get_settings()
    table_name = settings.dynamodb_table
    client = get_boto_session().client("dynamodb", region_name=settings.aws_region)

    try:
        response = client.describe_table(TableName=table_name)
        status = response["Table"]["TableStatus"]
        logger.info("DynamoDB table %s exists (status=%s)", table_name, status)
        _ensure_user_gsi(client, table_name, response["Table"])
        return
    except ClientError as exc:
        code = exc.response.get("Error", {}).get("Code", "")
        if code != "ResourceNotFoundException":
            raise

    logger.info("Creating DynamoDB table %s in %s …", table_name, settings.aws_region)
    try:
        client.create_table(
            TableName=table_name,
            KeySchema=[{"AttributeName": "jobId", "KeyType": "HASH"}],
            AttributeDefinitions=[
                {"AttributeName": "jobId", "AttributeType": "S"},
                {"AttributeName": "userId", "AttributeType": "S"},
                {"AttributeName": "createdAt", "AttributeType": "S"},
            ],
            GlobalSecondaryIndexes=[
                {
                    "IndexName": GSI_NAME,
                    "KeySchema": [
                        {"AttributeName": "userId", "KeyType": "HASH"},
                        {"AttributeName": "createdAt", "KeyType": "RANGE"},
                    ],
                    "Projection": {"ProjectionType": "ALL"},
                }
            ],
            BillingMode="PAY_PER_REQUEST",
        )
    except ClientError as exc:
        if exc.response.get("Error", {}).get("Code") != "ResourceInUseException":
            raise

    waiter = client.get_waiter("table_exists")
    waiter.wait(TableName=table_name)
    logger.info("DynamoDB table %s is ready", table_name)


def _ensure_user_gsi(client, table_name: str, table: dict) -> None:
    indexes = table.get("GlobalSecondaryIndexes") or []
    if any(i.get("IndexName") == GSI_NAME for i in indexes):
        return

    logger.info("Adding GSI %s to %s …", GSI_NAME, table_name)
    try:
        client.update_table(
            TableName=table_name,
            AttributeDefinitions=[
                {"AttributeName": "userId", "AttributeType": "S"},
                {"AttributeName": "createdAt", "AttributeType": "S"},
            ],
            GlobalSecondaryIndexUpdates=[
                {
                    "Create": {
                        "IndexName": GSI_NAME,
                        "KeySchema": [
                            {"AttributeName": "userId", "KeyType": "HASH"},
                            {"AttributeName": "createdAt", "KeyType": "RANGE"},
                        ],
                        "Projection": {"ProjectionType": "ALL"},
                    }
                }
            ],
        )
    except ClientError as exc:
        code = exc.response.get("Error", {}).get("Code", "")
        if code in ("ResourceInUseException", "LimitExceededException"):
            logger.warning("GSI %s update in progress or limited: %s", GSI_NAME, code)
            return
        raise

    waiter = client.get_waiter("table_exists")
    waiter.wait(TableName=table_name)
    logger.info("GSI %s ready on %s", GSI_NAME, table_name)
