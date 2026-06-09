const KEY = "vhois_tokens";
const PKCE_KEY = "vhois_pkce";

export type AuthConfig = {
  enabled: boolean;
  clientId: string;
  domain: string;
  redirectUri: string;
  logoutUri: string;
  scopes: string;
};

export type AuthUser = { userId: string; email: string };

type Tokens = { access: string; id: string; refresh?: string; email?: string };

function b64url(buf: ArrayBuffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  const part = token.split(".")[1];
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  return JSON.parse(atob(b64 + pad));
}

function randomVerifier() {
  const a = new Uint8Array(32);
  crypto.getRandomValues(a);
  return b64url(a.buffer);
}

async function challenge(verifier: string) {
  const data = new TextEncoder().encode(verifier);
  return b64url(await crypto.subtle.digest("SHA-256", data));
}

export async function loadAuthConfig(): Promise<AuthConfig> {
  const r = await fetch("/api/auth/config");
  if (!r.ok) throw new Error("Auth config unavailable");
  return r.json();
}

export function getStoredTokens(): Tokens | null {
  const raw = sessionStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Tokens) : null;
}

export function getAccessToken(): string | null {
  return getStoredTokens()?.access ?? null;
}

export function clearTokens() {
  sessionStorage.removeItem(KEY);
  localStorage.removeItem(PKCE_KEY);
}

export async function login(cfg: AuthConfig) {
  await startOAuth(cfg, "oauth2/authorize");
}

export async function signUp(cfg: AuthConfig) {
  await startOAuth(cfg, "signup");
}

async function startOAuth(cfg: AuthConfig, path: "oauth2/authorize" | "signup") {
  const verifier = randomVerifier();
  localStorage.setItem(PKCE_KEY, verifier);
  const params = new URLSearchParams({
    client_id: cfg.clientId,
    response_type: "code",
    scope: cfg.scopes,
    redirect_uri: cfg.redirectUri,
    code_challenge: await challenge(verifier),
    code_challenge_method: "S256",
  });
  if (sessionStorage.getItem("vhois_signed_out")) {
    params.set("prompt", "login");
    sessionStorage.removeItem("vhois_signed_out");
  }
  window.location.href = `https://${cfg.domain}/${path}?${params}`;
}

export async function handleAuthCallback(_cfg: AuthConfig): Promise<Tokens> {
  const params = new URLSearchParams(window.location.search);
  const code = params.get("code");
  const verifier = localStorage.getItem(PKCE_KEY);
  if (!code || !verifier) throw new Error("Missing auth code or PKCE verifier");

  const r = await fetch("/api/auth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code, codeVerifier: verifier }),
  });
  if (!r.ok) throw new Error(await r.text());

  const data = await r.json();
  const idPayload = decodeJwtPayload(data.id_token);
  const tokens: Tokens = {
    access: data.access_token,
    id: data.id_token,
    refresh: data.refresh_token,
    email: String(idPayload.email ?? ""),
  };
  sessionStorage.setItem(KEY, JSON.stringify(tokens));
  localStorage.removeItem(PKCE_KEY);
  window.history.replaceState({}, "", "/");
  return tokens;
}

export function logout(cfg: AuthConfig) {
  clearTokens();
  sessionStorage.setItem("vhois_signed_out", "1");
  window.location.replace(cfg.logoutUri || window.location.origin);
}

export async function fetchMe(): Promise<AuthUser> {
  const token = getAccessToken();
  const r = await fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } });
  if (!r.ok) throw new Error("Not authenticated");
  return r.json();
}
