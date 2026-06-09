#!/usr/bin/env bash
# Run with ADMIN AWS credentials (console user), NOT vhois-ai-demo-s3-user.
# Example: AWS_PROFILE=admin ./scripts/enable_bedrock_nova.sh

set -euo pipefail
REGION="${BEDROCK_REGION:-ap-south-1}"
MODEL_ID="${BEDROCK_MODEL_ID:-amazon.nova-micro-v1:0}"

echo "Region: $REGION  Model: $MODEL_ID"
echo "Checking availability..."
aws bedrock get-foundation-model-availability \
  --model-id "$MODEL_ID" \
  --region "$REGION" 2>/dev/null || true

echo "Listing agreement offers..."
OFFERS=$(aws bedrock list-foundation-model-agreement-offers \
  --model-id "$MODEL_ID" \
  --region "$REGION" \
  --output json)

TOKEN=$(echo "$OFFERS" | python3 -c "
import json,sys
d=json.load(sys.stdin)
offers=d.get('offers') or d.get('agreementOffers') or []
if not offers:
    sys.exit(1)
# pick first offer token
o=offers[0]
print(o.get('offerToken') or o.get('offerId') or '')
" 2>/dev/null) || TOKEN=""

if [[ -z "$TOKEN" ]]; then
  echo "No offer token in response. Trying create without token (some models)..."
  aws bedrock create-foundation-model-agreement \
    --model-id "$MODEL_ID" \
    --region "$REGION" || true
else
  echo "Creating foundation model agreement..."
  aws bedrock create-foundation-model-agreement \
    --model-id "$MODEL_ID" \
    --offer-token "$TOKEN" \
    --region "$REGION"
fi

echo "After agreement:"
aws bedrock get-foundation-model-availability \
  --model-id "$MODEL_ID" \
  --region "$REGION"

echo "Testing invoke..."
aws bedrock-runtime invoke-model \
  --model-id "$MODEL_ID" \
  --region "$REGION" \
  --content-type application/json \
  --accept application/json \
  --body '{"messages":[{"role":"user","content":[{"text":"Say OK"}]}],"inferenceConfig":{"max_new_tokens":20}}' \
  /tmp/bedrock-out.json && echo "Invoke OK:" && head -c 200 /tmp/bedrock-out.json
