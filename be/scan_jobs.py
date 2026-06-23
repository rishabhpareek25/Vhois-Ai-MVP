"""Quick DynamoDB scan to find all jobs — useful for locating lost recordings."""
import os, json, sys
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(Path(__file__).parent / ".env", override=True)

import boto3
from decimal import Decimal

region = os.getenv("AWS_REGION", "ap-south-1")
table_name = os.getenv("DYNAMODB_TABLE", "VhoisDemoJobs")

kwargs: dict = dict(region_name=region)
if os.getenv("AWS_ACCESS_KEY_ID"):
    kwargs["aws_access_key_id"] = os.getenv("AWS_ACCESS_KEY_ID")
    kwargs["aws_secret_access_key"] = os.getenv("AWS_SECRET_ACCESS_KEY")
    if os.getenv("AWS_SESSION_TOKEN"):
        kwargs["aws_session_token"] = os.getenv("AWS_SESSION_TOKEN")

dynamodb = boto3.resource("dynamodb", **kwargs)
table = dynamodb.Table(table_name)

def to_native(v):
    if isinstance(v, Decimal):
        return int(v) if v % 1 == 0 else float(v)
    if isinstance(v, dict):
        return {k: to_native(x) for k, x in v.items()}
    if isinstance(v, list):
        return [to_native(x) for x in v]
    return v

print(f"Scanning table: {table_name} in {region}", flush=True)
resp = table.scan()
items = list(resp.get("Items", []))
while "LastEvaluatedKey" in resp:
    resp = table.scan(ExclusiveStartKey=resp["LastEvaluatedKey"])
    items.extend(resp.get("Items", []))

recent = sorted(items, key=lambda x: x.get("createdAt", ""), reverse=True)
print(f"\nTotal jobs in DB: {len(items)}")
print("=" * 80)
for j in recent[:30]:
    d = to_native(j)
    print(json.dumps({
        "jobId":     d.get("jobId"),
        "userId":    d.get("userId"),
        "fileName":  d.get("fileName"),
        "status":    d.get("status"),
        "createdAt": d.get("createdAt"),
        "updatedAt": d.get("updatedAt"),
        "language":  d.get("language"),
        "audioS3Key": d.get("audioS3Key"),
    }, indent=None))
