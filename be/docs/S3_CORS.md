# S3 CORS for browser uploads

When the UI uploads audio **directly to S3** (presigned PUT), the browser sends an **OPTIONS** preflight to S3.  
If the bucket has no CORS rule for your origin (`http://localhost:5173`), you get **403 on OPTIONS** and **CORS error** on PUT.

## Fix option A — Automatic (on backend startup)

1. Add to IAM policy on `vhois-ai-demo-s3-user`:

```json
{
  "Sid": "S3BucketCORS",
  "Effect": "Allow",
  "Action": ["s3:PutBucketCORS", "s3:GetBucketCORS"],
  "Resource": "arn:aws:s3:::vhois-ai-demo-platform"
}
```

2. In `be/.env` (default is on):

```env
S3_AUTO_CONFIGURE_CORS=true
```

3. Restart uvicorn. Logs should show: `S3 bucket vhois-ai-demo-platform CORS updated for origins: ...`

## Fix option B — AWS Console (manual)

1. **S3** → bucket **vhois-ai-demo-platform** → **Permissions** → **Cross-origin resource sharing (CORS)**
2. Edit and paste:

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST", "HEAD"],
    "AllowedOrigins": [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://13.234.53.109",
      "http://13.234.53.109:5173"
    ],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

3. Save → hard-refresh browser → retry upload.

## Extra origins

```env
S3_CORS_ORIGINS_EXTRA=http://13.234.53.109:5173,https://your-domain.com
```
