from datetime import datetime, timezone
from decimal import Decimal
from typing import Any, Optional

from botocore.exceptions import ClientError

from app.aws_client import dynamodb_resource
from app.aws_errors import raise_http_for_client_error
from app.config import get_settings

settings = get_settings()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _to_dynamo(value: Any) -> Any:
    if isinstance(value, float):
        return Decimal(str(value))
    if isinstance(value, dict):
        return {k: _to_dynamo(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_to_dynamo(v) for v in value]
    return value


def _from_dynamo(value: Any) -> Any:
    if isinstance(value, Decimal):
        if value % 1 == 0:
            return int(value)
        return float(value)
    if isinstance(value, dict):
        return {k: _from_dynamo(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_from_dynamo(v) for v in value]
    return value


class DynamoDBService:
    def __init__(self) -> None:
        self.resource = dynamodb_resource()
        self.table = self.resource.Table(settings.dynamodb_table)

    def create_job(self, item: dict[str, Any]) -> dict[str, Any]:
        now = _now_iso()
        record = {
            **item,
            "createdAt": now,
            "updatedAt": now,
        }
        try:
            self.table.put_item(Item=_to_dynamo(record))
        except ClientError as exc:
            raise_http_for_client_error(exc, context="DynamoDB PutItem (create job)")
        return _from_dynamo(record)

    def get_job(self, job_id: str) -> Optional[dict[str, Any]]:
        try:
            response = self.table.get_item(Key={"jobId": job_id})
        except ClientError as exc:
            raise_http_for_client_error(exc, context="DynamoDB GetItem")
        item = response.get("Item")
        if not item:
            return None
        return _from_dynamo(item)

    def update_job(self, job_id: str, updates: dict[str, Any]) -> dict[str, Any]:
        updates = {**updates, "updatedAt": _now_iso()}
        expr_parts: list[str] = []
        attr_names: dict[str, str] = {}
        attr_values: dict[str, Any] = {}

        for idx, (key, value) in enumerate(updates.items()):
            name_key = f"#k{idx}"
            value_key = f":v{idx}"
            expr_parts.append(f"{name_key} = {value_key}")
            attr_names[name_key] = key
            attr_values[value_key] = _to_dynamo(value)

        update_expression = "SET " + ", ".join(expr_parts)
        try:
            response = self.table.update_item(
                Key={"jobId": job_id},
                UpdateExpression=update_expression,
                ExpressionAttributeNames=attr_names,
                ExpressionAttributeValues=attr_values,
                ReturnValues="ALL_NEW",
            )
        except ClientError as exc:
            raise_http_for_client_error(exc, context="DynamoDB UpdateItem")
        return _from_dynamo(response["Attributes"])

    def list_jobs_for_user(self, user_id: str) -> list[dict[str, Any]]:
        try:
            return self._query_user_index(user_id)
        except ClientError as exc:
            code = exc.response.get("Error", {}).get("Code", "")
            if code != "ValidationException":
                raise_http_for_client_error(exc, context="DynamoDB Query userId-index")
        # GSI missing or not ready — scan + filter (no UpdateTable permission needed)
        items: list[dict[str, Any]] = []
        try:
            response = self.table.scan(
                FilterExpression="userId = :uid",
                ExpressionAttributeValues={":uid": user_id},
            )
            items.extend(_from_dynamo(v) for v in response.get("Items", []))
            while "LastEvaluatedKey" in response:
                response = self.table.scan(
                    FilterExpression="userId = :uid",
                    ExpressionAttributeValues={":uid": user_id},
                    ExclusiveStartKey=response["LastEvaluatedKey"],
                )
                items.extend(_from_dynamo(v) for v in response.get("Items", []))
        except ClientError as exc:
            raise_http_for_client_error(exc, context="DynamoDB Scan (list jobs)")
        items.sort(key=lambda j: j.get("createdAt") or "", reverse=True)
        return items

    def _query_user_index(self, user_id: str) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        response = self.table.query(
            IndexName="userId-index",
            KeyConditionExpression="userId = :uid",
            ExpressionAttributeValues={":uid": user_id},
            ScanIndexForward=False,
        )
        items.extend(_from_dynamo(v) for v in response.get("Items", []))
        while "LastEvaluatedKey" in response:
            response = self.table.query(
                IndexName="userId-index",
                KeyConditionExpression="userId = :uid",
                ExpressionAttributeValues={":uid": user_id},
                ScanIndexForward=False,
                ExclusiveStartKey=response["LastEvaluatedKey"],
            )
            items.extend(_from_dynamo(v) for v in response.get("Items", []))
        return items

    def scan_jobs(self) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        try:
            response = self.table.scan()
            items.extend(_from_dynamo(v) for v in response.get("Items", []))
            while "LastEvaluatedKey" in response:
                response = self.table.scan(
                    ExclusiveStartKey=response["LastEvaluatedKey"]
                )
                items.extend(_from_dynamo(v) for v in response.get("Items", []))
        except ClientError as exc:
            raise_http_for_client_error(exc, context="DynamoDB Scan")
        return items

    def delete_job(self, job_id: str) -> bool:
        try:
            self.table.delete_item(Key={"jobId": job_id})
        except ClientError as exc:
            raise_http_for_client_error(exc, context="DynamoDB DeleteItem")
        return True


dynamodb_service = DynamoDBService()
