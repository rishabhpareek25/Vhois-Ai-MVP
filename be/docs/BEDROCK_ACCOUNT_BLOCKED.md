# Bedrock "Operation not allowed" (account + playground)

If **Playground → Run** shows `ValidationException: Operation not allowed` while logged in as **admin**, the problem is **your AWS account**, not IAM or this app.

`vhois-ai-demo-s3-user` will never work until the **account** can run Nova in **ap-south-1**.

---

## Fix AWS CLI on Mac (optional)

Homebrew `awscli` can break on Python 3.14. Use the official installer instead:

```bash
curl "https://awscli.amazonaws.com/AWSCLIV2.pkg" -o /tmp/AWSCLIV2.pkg
sudo installer -pkg /tmp/AWSCLIV2.pkg -target /
/usr/local/bin/aws --version
```

Or use **AWS CloudShell** (no local install) — see below.

---

## Recommended: AWS CloudShell (browser)

1. Log in to AWS Console as **admin** (account `164607046276`).
2. Region: **ap-south-1 (Mumbai)**.
3. Click the **CloudShell** icon in the top bar (terminal icon).
4. Wait for CloudShell to start in **ap-south-1**.

Run:

```bash
aws sts get-caller-identity

aws bedrock get-foundation-model-availability \
  --model-id amazon.nova-micro-v1:0 \
  --region ap-south-1
```

Note `authorizationStatus`. If `NOT_AUTHORIZED`:

```bash
aws bedrock list-foundation-model-agreement-offers \
  --model-id amazon.nova-micro-v1:0 \
  --region ap-south-1
```

Copy `offerToken` from the first offer, then:

```bash
aws bedrock create-foundation-model-agreement \
  --model-id amazon.nova-micro-v1:0 \
  --offer-token "PASTE_OFFER_TOKEN" \
  --region ap-south-1

aws bedrock get-foundation-model-availability \
  --model-id amazon.nova-micro-v1:0 \
  --region ap-south-1
```

Test invoke:

```bash
aws bedrock-runtime invoke-model \
  --model-id apac.amazon.nova-micro-v1:0 \
  --region ap-south-1 \
  --content-type application/json \
  --accept application/json \
  --body '{"messages":[{"role":"user","content":[{"text":"Say OK"}]}],"inferenceConfig":{"max_new_tokens":20}}' \
  /tmp/out.json && cat /tmp/out.json
```

If this succeeds, EC2 app MOM will work after IAM policy is applied.

---

## Try another region in console

Some accounts work in **us-east-1** before **ap-south-1**:

1. Switch console to **US East (N. Virginia)**.
2. Bedrock → Model catalog → Nova Micro → Playground → Run `Say OK`.
3. If it works there, either:
   - Enable access in ap-south-1 the same way, or
   - Temporarily set on EC2 `.env`:
     ```env
     BEDROCK_REGION=us-east-1
     BEDROCK_MODEL_ID=us.amazon.nova-micro-v1:0
     ```
   - And add IAM for `us-east-1` inference profile + foundation model.

---

## If playground AND CloudShell both fail

Common causes:

| Cause | What to do |
|-------|------------|
| New / unverified account | Run a small EC2 15+ min; wait for "account validated" email |
| Bedrock not enabled for account | AWS Support → **Service limit / Account** → Bedrock model access |
| Organization SCP | Org admin must allow `bedrock:*` in ap-south-1 |
| Commercial terms not accepted | AWS Billing → accept all agreements |

**Support case text:**

> Account 164607046276 cannot invoke Amazon Bedrock foundation model amazon.nova-micro-v1:0 or inference profile apac.amazon.nova-micro-v1:0 in ap-south-1. Console Playground and InvokeModel return ValidationException "Operation not allowed". authorizationStatus appears NOT_AUTHORIZED. Please enable Bedrock Nova Micro for this account in ap-south-1.

---

## App workaround (no Bedrock)

MOM requires Bedrock. Transcription does **not**. Until Bedrock works, use Transcript + Speakers tabs only.
