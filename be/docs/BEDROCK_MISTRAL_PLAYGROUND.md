# Mistral 7B + Playground "Operation not allowed"

Your IAM is working (errors changed from `AccessDeniedException` to `Operation not allowed`).  
**Playground failing as admin** means the **AWS account** cannot invoke Bedrock yet—not a bug in this app.

Model ID for Mistral 7B Instruct:

```text
mistral.mistral-7b-instruct-v0:2
```

Region: **us-east-1** (match `BEDROCK_REGION` in `.env`).

---

## Why Playground shows Operation not allowed

Common causes (check in order):

### 1. Using the root user in Playground

AWS Marketplace **blocks the root user** from subscribing to models. Many third-party models (including **Mistral**) need a one-time Marketplace subscription on first invoke.

**Fix:** Use a normal IAM user (not root) with:

- `AmazonBedrockFullAccess` (or your custom Bedrock policy)
- `AWSMarketplaceManageSubscriptions` or `AWSMarketplaceFullAccess` (for first-time subscribe)

Log in as that user → Bedrock → Mistral → Playground → Run once.

### 2. Mistral = Marketplace subscription

Mistral is offered via **AWS Marketplace**. The account must complete subscription once.

**Console check:**

1. **AWS Marketplace** → **Manage subscriptions** — any Bedrock/Mistral pending?
2. **Bedrock** → **Model catalog** → Mistral 7B → look for **Subscribe** / **Enable** (not only Playground).

**CloudShell (admin IAM user, us-east-1):**

```bash
aws bedrock get-foundation-model-availability \
  --model-id mistral.mistral-7b-instruct-v0:2 \
  --region us-east-1
```

If `authorizationStatus` is `NOT_AUTHORIZED`, list and accept agreement:

```bash
aws bedrock list-foundation-model-agreement-offers \
  --model-id mistral.mistral-7b-instruct-v0:2 \
  --region us-east-1

# Paste offerToken from output:
aws bedrock create-foundation-model-agreement \
  --model-id mistral.mistral-7b-instruct-v0:2 \
  --offer-token "PASTE_OFFER_TOKEN" \
  --region us-east-1
```

### 3. Account verification still in progress

On new or lightly used accounts, Bedrock may show:

> Your account verification is in progress

Nothing in IAM fixes this. Wait 24–72 hours or open AWS Support (below).

### 4. Bedrock never enabled for the account

In **Amazon Bedrock** console (us-east-1), complete any first-time **Get started** / service enablement banner.

---

## Optional: Marketplace permissions for `vhois-ai-demo-s3-user`

Add this **second statement** to `vhois-ai-demo-s3-policy` so the demo user can auto-subscribe on first invoke (if your account allows it):

```json
{
  "Sid": "BedrockMarketplaceSubscribe",
  "Effect": "Allow",
  "Action": [
    "aws-marketplace:Subscribe",
    "aws-marketplace:Unsubscribe",
    "aws-marketplace:ViewSubscriptions"
  ],
  "Resource": "*",
  "Condition": {
    "StringEquals": {
      "aws:CalledViaLast": "bedrock.amazonaws.com"
    }
  }
}
```

Prefer completing subscription once with an **admin IAM user** in Playground, then keep the demo user policy as-is.

---

## AWS Support (free case)

If Playground still fails after a non-root IAM user with Marketplace access:

1. **Support** → **Create case**
2. Category: **Account and billing** (no paid support plan required)
3. Subject: `Bedrock ValidationException Operation not allowed - all models`
4. Include:
   - Account ID: `164607046276`
   - Region: `us-east-1`
   - Model: `mistral.mistral-7b-instruct-v0:2`
   - Playground error: `ValidationException: Operation not allowed`
   - `get-foundation-model-availability` shows `NOT_AUTHORIZED` (attach CLI output)

---

## After Playground works once

On EC2:

```bash
cd /opt/vhois-ai-demo-product/be
.venv/bin/python scripts/probe_bedrock_models.py
```

Expect: `OK mistral.mistral-7b-instruct-v0:2`

Then restart uvicorn and generate MOM in the UI.
