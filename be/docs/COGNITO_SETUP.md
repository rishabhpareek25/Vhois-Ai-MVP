# Amazon Cognito setup

We use **React PKCE + FastAPI JWT validation** (not Flask authlib).

## AWS Console checklist

### 1. App client (use a **public** SPA client for PKCE)
- **Allowed callback URLs:** `https://dashboard.vhoisai.in/auth/callback`, `http://localhost:5173/auth/callback`
- **Allowed sign-out URLs:** `https://dashboard.vhoisai.in`, `http://localhost:5173`
- **OAuth grant types:** Authorization code
- **OpenID scopes:** `openid`, `email`, `profile`
- Enable **PKCE** (no client secret in the browser)

### 2. Hosted UI domain
Cognito → App integration → Domain → create domain (e.g. `vhois-auth`).
Set `COGNITO_DOMAIN=vhois-auth.auth.us-east-1.amazoncognito.com` in `be/.env`.

### 3. DynamoDB
On backend restart, a GSI **`userId-index`** is added to `VhoisDemoJobs`:
- Partition key: `userId`
- Sort key: `createdAt`

Each job stores `userId` (Cognito `sub`). Old jobs without `userId` are not visible to logged-in users.

### 4. IAM (EC2 role)
No change for Cognito if using JWT validation only. Ensure DynamoDB `UpdateTable` for GSI if table already exists.

## Backend `.env`
```
AUTH_ENABLED=true
COGNITO_REGION=us-east-1
COGNITO_USER_POOL_ID=us-east-1_uAHnLrLgk
COGNITO_CLIENT_ID=5jekut6fq59hf4uaholblksatn
COGNITO_DOMAIN=your-prefix.auth.us-east-1.amazoncognito.com
COGNITO_REDIRECT_URI=https://dashboard.vhoisai.in/auth/callback
COGNITO_LOGOUT_URI=https://dashboard.vhoisai.in
```

Install deps: `pip install python-jose[cryptography]`

Restart: `sudo systemctl restart vhois-demo-backend`

## Flow
1. User clicks **Sign in** → Cognito Hosted UI
2. Redirect to `/auth/callback` with code → tokens in sessionStorage
3. API calls send `Authorization: Bearer <access_token>`
4. Backend verifies JWT against Cognito JWKS and filters jobs by `userId`
