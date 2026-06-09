#!/usr/bin/env python3
"""
One-time: accept Amazon Nova Micro agreement for the AWS account.

Run with ADMIN credentials (console user), NOT vhois-ai-demo-s3-user:

  cd /opt/vhois-ai-demo-product/be
  AWS_ACCESS_KEY_ID=... AWS_SECRET_ACCESS_KEY=... AWS_REGION=ap-south-1 \\
    .venv/bin/python scripts/accept_bedrock_nova_agreement.py

Or: aws configure profile admin && AWS_PROFILE=admin python scripts/...
"""

from __future__ import annotations

import os
import sys

import boto3
from botocore.exceptions import ClientError

REGION = os.getenv("AWS_REGION", os.getenv("BEDROCK_REGION", "ap-south-1"))
MODEL_ID = os.getenv("BEDROCK_MODEL_ID", "amazon.nova-micro-v1:0")
# Agreement API uses foundation model id, not inference profile id
if MODEL_ID.startswith(("apac.", "us.", "eu.")):
    MODEL_ID = "amazon.nova-micro-v1:0"


def main() -> int:
    client = boto3.client("bedrock", region_name=REGION)
    runtime = boto3.client("bedrock-runtime", region_name=REGION)

    print(f"Region: {REGION}  Model: {MODEL_ID}")

    try:
        avail = client.get_foundation_model_availability(modelId=MODEL_ID)
        auth = avail.get("authorizationStatus", "?")
        print(f"authorizationStatus: {auth}")
        if auth == "AUTHORIZED":
            print("Already authorized — testing invoke...")
            return test_invoke(runtime)
    except ClientError as exc:
        print(f"get_foundation_model_availability: {exc.response['Error']['Code']}")

    print("Listing agreement offers...")
    try:
        offers_resp = client.list_foundation_model_agreement_offers(modelId=MODEL_ID)
    except ClientError as exc:
        print(f"FAILED list offers: {exc.response['Error']['Message']}")
        print("Use admin IAM with bedrock:ListFoundationModelAgreementOffers")
        return 1

    offers = offers_resp.get("offers") or []
    if not offers:
        print("No offers returned. Accept access in Bedrock console → Model catalog → Nova Micro → Playground → Run")
        return 1

    token = offers[0].get("offerToken") or offers[0].get("offerId")
    print(f"Creating agreement (offer token length {len(token or '')})...")
    try:
        client.create_foundation_model_agreement(modelId=MODEL_ID, offerToken=token)
        print("Agreement created.")
    except ClientError as exc:
        code = exc.response["Error"]["Code"]
        print(f"create_foundation_model_agreement: {code} — {exc.response['Error']['Message']}")
        if code != "ValidationException":
            return 1

    avail = client.get_foundation_model_availability(modelId=MODEL_ID)
    print(f"authorizationStatus: {avail.get('authorizationStatus')}")

    return test_invoke(runtime)


def test_invoke(runtime) -> int:
    import json

    body = {
        "messages": [{"role": "user", "content": [{"text": "Say OK"}]}],
        "inferenceConfig": {"max_new_tokens": 20, "temperature": 0.2},
    }
    profile_id = os.getenv("BEDROCK_INFERENCE_PROFILE_ID", "apac.amazon.nova-micro-v1:0")
    try:
        runtime.invoke_model(
            modelId=profile_id,
            body=json.dumps(body),
            contentType="application/json",
            accept="application/json",
        )
        print(f"Invoke OK with modelId={profile_id}")
        return 0
    except ClientError as exc:
        print(f"Invoke failed: {exc.response['Error']['Code']} — {exc.response['Error']['Message']}")
        return 1


if __name__ == "__main__":
    sys.exit(main())
