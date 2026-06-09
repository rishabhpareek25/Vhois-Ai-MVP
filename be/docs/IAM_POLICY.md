# IAM policy for `vhois-ai-demo-s3-user`

## Your table already exists

In AWS Console (screenshot): **`VhoisDemoJobs`** is **Active** in **ap-south-1**, partition key **`jobId`** (String).

You do **not** need to create it manually again. The backend also runs `ensure_jobs_table()` on startup (skips if the table exists).

The **503 error** is only because your IAM policy has **S3 only** — no DynamoDB permissions.

---

## Exact steps to fix IAM

### Step 1 — Open the policy

1. AWS Console → **IAM** → **Policies**
2. Search **`vhois-ai-demo-s3-policy`** → click it
3. **Edit** → **JSON** tab

### Step 2 — Replace JSON with this (S3 + DynamoDB + Bedrock)

Keeps your S3 rules and adds DynamoDB + Bedrock for this demo:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "S3BucketCORS",
      "Effect": "Allow",
      "Action": ["s3:PutBucketCORS", "s3:GetBucketCORS"],
      "Resource": "arn:aws:s3:::vhois-ai-demo-platform"
    },
    {
      "Sid": "ListBucketOnlyThisBucket",
      "Effect": "Allow",
      "Action": ["s3:ListBucket"],
      "Resource": "arn:aws:s3:::vhois-ai-demo-platform"
    },
    {
      "Sid": "ReadWriteObjectsOnlyThisBucket",
      "Effect": "Allow",
      "Action": [
        "s3:GetObject",
        "s3:PutObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::vhois-ai-demo-platform/*"
    },
    {
      "Sid": "DynamoDBJobsTable",
      "Effect": "Allow",
      "Action": [
        "dynamodb:DescribeTable",
        "dynamodb:PutItem",
        "dynamodb:GetItem",
        "dynamodb:UpdateItem",
        "dynamodb:Scan",
        "dynamodb:CreateTable"
      ],
      "Resource": "arn:aws:dynamodb:ap-south-1:164607046276:table/VhoisDemoJobs"
    },
    {
      "Sid": "BedrockInvokeAllTextModels",
      "Effect": "Allow",
      "Action": [
        "bedrock:InvokeModel",
        "bedrock:InvokeModelWithResponseStream",
        "bedrock:GetInferenceProfile",
        "bedrock:ListFoundationModels"
      ],
      "Resource": [
        "arn:aws:bedrock:*::foundation-model/*",
        "arn:aws:bedrock:*:164607046276:inference-profile/*"
      ]
    }
  ]
}
```

### Step 3 — Save

1. **Next** → **Save changes**
2. Wait ~30 seconds for IAM to propagate

### Step 4 — Confirm user has this policy

1. **IAM** → **Users** → **`vhois-ai-demo-s3-user`**
2. **Permissions** → ensure **`vhois-ai-demo-s3-policy`** is attached

### Step 5 — Enable Bedrock model (for MOM later)

1. **Amazon Bedrock** → region **ap-south-1**
2. **Model access** → enable **Amazon Nova Micro**

---

## Verify on EC2

```bash
cd /opt/vhois-ai-demo-product/be
source .venv/bin/activate

# Restart backend so startup runs table check
# Ctrl+C uvicorn, then:
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

In another terminal:

```bash
curl -s -X POST http://127.0.0.1:8000/api/jobs/upload-url \
  -H "Content-Type: application/json" \
  -d '{"fileName":"test.mp3","contentType":"audio/mpeg","language":"en","speakerMode":"auto"}' | python3 -m json.tool
```

Expected: `"jobId"` and `"uploadUrl"` — not 503.

---

## Optional: disable auto-create in code

If you always create tables manually, in `be/.env`:

```env
DYNAMODB_AUTO_CREATE_TABLE=false
```

Default is `true` (create only when missing).
