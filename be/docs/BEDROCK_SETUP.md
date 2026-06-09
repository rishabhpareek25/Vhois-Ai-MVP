# Bedrock MOM setup (cheap AWS models)

The backend **auto-tries** several low-cost Bedrock models (Nova Lite, Mistral 7B, Llama 3 8B, Claude Haiku, Nova Micro profiles) until one works.

```bash
cd be && .venv/bin/python scripts/probe_bedrock_models.py
```

When a model succeeds, set `BEDROCK_MODEL_ID` in `.env` to that value.

---

## Recommended `be/.env` (ap-south-1)

```env
BEDROCK_REGION=ap-south-1
BEDROCK_MODEL_ID=amazon.nova-lite-v1:0
BEDROCK_AUTO_SELECT=true
BEDROCK_USE_CONVERSE=true
```

Restart uvicorn after saving.

### Nova Micro (cross-region profile)

If Nova Micro is **enabled** on your account, you can use the APAC inference profile:

| Foundation only (may fail in Mumbai) | Cross-region profile |
|-------------------------------------|----------------------|
| `amazon.nova-micro-v1:0` | **`apac.amazon.nova-micro-v1:0`** |

`Operation not allowed` on Nova = **account** has not enabled that model (not fixable in code). Use **Nova Lite** or **Mistral 7B** from the model catalog instead.

---

## Step 2 — Update IAM policy (required)

Copy the full policy from **`be/docs/vhois-ai-demo-s3-policy.json`** into **`vhois-ai-demo-s3-policy`** (S3 + DynamoDB + Bedrock). The Bedrock block allows **any** foundation model and inference profile in your account:

```json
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
```

Save policy → wait 30s.

---

## Step 3 — Console: run Playground once (admin)

1. Region **ap-south-1**
2. **Model catalog** → **Nova Micro** → **Open in playground**
3. Type `Say OK` → **Run**
4. If prompted, accept **EULA** / terms

---

## Step 4 — Test on EC2

```bash
cd /opt/vhois-ai-demo-product/be
source .venv/bin/activate
set -a && source .env && set +a

python3 -c "
import json, os, boto3
c = boto3.client('bedrock-runtime', region_name='ap-south-1',
    aws_access_key_id=os.environ['AWS_ACCESS_KEY_ID'],
    aws_secret_access_key=os.environ['AWS_SECRET_ACCESS_KEY'])
body = {'messages':[{'role':'user','content':[{'text':'Say OK'}]}],'inferenceConfig':{'max_new_tokens':20}}
r = c.invoke_model(modelId='apac.amazon.nova-micro-v1:0', body=json.dumps(body),
    contentType='application/json', accept='application/json')
print('SUCCESS', r['ResponseMetadata']['HTTPStatusCode'])
"
```

Expected: **`SUCCESS 200`**. Then **Generate MOM** in the UI works.

---

## Playground still says "Operation not allowed"?

That is an **account block**, not IAM. See **`be/docs/BEDROCK_ACCOUNT_BLOCKED.md`** (CloudShell, Support case, region try).

---

## IAM is fixed when you see this

| Error | Meaning |
|-------|---------|
| `AccessDeniedException` … `inference-profile/apac...` | IAM policy ARN wrong → use policy with account id `164607046276` |
| **`ValidationException: Operation not allowed`** | **IAM OK** — account has not accepted Nova model access yet |

Your terminal now shows **Operation not allowed** → fix is **account access**, not IAM.

---

## Step A — Playground (admin user `rishabhpareek`)

1. Region **ap-south-1**
2. **Model catalog** → **Nova Micro**
3. Scroll to **End User License Agreement (EULA)** → click **View EULA** → accept if shown
4. **Open in playground** → type `Say OK` → **Run**
5. Must get a real reply (not “Operation not allowed”)

---

## Step B — Accept agreement (admin, one time)

### Option 1 — Install AWS CLI on Mac

```bash
brew install awscli
aws configure
# use admin access keys for account 164607046276

aws bedrock list-foundation-model-agreement-offers \
  --model-id amazon.nova-micro-v1:0 \
  --region ap-south-1

aws bedrock create-foundation-model-agreement \
  --model-id amazon.nova-micro-v1:0 \
  --offer-token <TOKEN_FROM_ABOVE> \
  --region ap-south-1

aws bedrock get-foundation-model-availability \
  --model-id amazon.nova-micro-v1:0 \
  --region ap-south-1
```

Want `"authorizationStatus": "AUTHORIZED"`.

### Option 2 — Script on EC2 with **admin** keys (temporary)

```bash
cd /opt/vhois-ai-demo-product/be
AWS_ACCESS_KEY_ID=<admin-key> AWS_SECRET_ACCESS_KEY=<admin-secret> \
  .venv/bin/python scripts/accept_bedrock_nova_agreement.py
```

Do **not** use `vhois-ai-demo-s3-user` for this script.

---

## Step C — Re-test with app user

```bash
set -a && source .env && set +a
python3 -c "
import json, os, boto3
c = boto3.client('bedrock-runtime', region_name='ap-south-1',
    aws_access_key_id=os.environ['AWS_ACCESS_KEY_ID'],
    aws_secret_access_key=os.environ['AWS_SECRET_ACCESS_KEY'])
body = {'messages':[{'role':'user','content':[{'text':'Say OK'}]}],'inferenceConfig':{'max_new_tokens':20}}
r = c.invoke_model(modelId='apac.amazon.nova-micro-v1:0', body=json.dumps(body),
    contentType='application/json', accept='application/json')
print('SUCCESS', r['ResponseMetadata']['HTTPStatusCode'])
"
```

---

## Error guide

| Error | Fix |
|-------|-----|
| `Operation not allowed` | Admin: Step A + B (account model access) |
| `AccessDeniedException` on `inference-profile` | IAM JSON with `164607046276` in ARN |
| Playground Run fails | AWS Support — account Bedrock may be restricted |

---

## AWS CLI (optional, on Mac)

```bash
brew install awscli
aws configure
# then agreement commands in older BEDROCK_SETUP versions if still NOT_AUTHORIZED
```

Docs: [Inference profiles](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-profiles.html), [Nova invoke](https://docs.aws.amazon.com/nova/latest/userguide/getting-started-console.html).
