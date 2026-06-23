import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import {
  clearSessionOnly,
  clearTokens,
  fetchMe,
  getAccessToken,
  getStoredTokens,
  handleAuthCallback,
  loadAuthConfig,
  login,
  logout,
  msUntilAccessTokenExpiry,
  refreshTokens,
  signUp,
  type AuthConfig,
  type AuthUser,
} from "./cognito";
import { registerSessionExtendHandler, setCriticalWorkActive } from "./sessionExtendBridge";
import { setAccessTokenGetter, setTokenRefresher } from "../api/client";
import { SessionExtendModal } from "../components/auth/SessionExtendModal";

type Ctx = {
  ready: boolean;
  config: AuthConfig | null;
  user: AuthUser | null;
  signingIn: boolean;
  signIn: () => void;
  signUp: () => void;
  signOut: () => void;
  setCriticalWork: (active: boolean) => void;
};

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [signingIn, setSigningIn] = useState(() =>
    new URLSearchParams(window.location.search).has("code")
  );
  const [extendOpen, setExtendOpen] = useState(false);
  const [extending, setExtending] = useState(false);
  const criticalWorkRef = useRef(false);
  const extendResolverRef = useRef<((ok: boolean) => void) | null>(null);

  const promptExtend = useCallback((): Promise<boolean> => {
    return new Promise((resolve) => {
      extendResolverRef.current = resolve;
      setExtendOpen(true);
    });
  }, []);

  const finishExtend = useCallback((ok: boolean) => {
    extendResolverRef.current?.(ok);
    extendResolverRef.current = null;
    if (ok) setExtendOpen(false);
  }, []);

  const handleExtend = useCallback(async () => {
    setExtending(true);
    try {
      await refreshTokens();
      finishExtend(true);
    } catch {
      finishExtend(false);
    } finally {
      setExtending(false);
    }
  }, [finishExtend]);

  const setCriticalWork = useCallback((active: boolean) => {
    criticalWorkRef.current = active;
    setCriticalWorkActive(active);
  }, []);

  useEffect(() => {
    setAccessTokenGetter(getAccessToken);
    setTokenRefresher(async () => {
      try {
        return await refreshTokens();
      } catch {
        if (criticalWorkRef.current) {
          const ok = await promptExtend();
          if (ok) {
            const token = getAccessToken();
            if (token) return token;
          }
        }
        clearTokens();
        setUser(null);
        throw new Error("Session expired — please sign in again.");
      }
    });
    registerSessionExtendHandler(() => promptExtend());
    return () => registerSessionExtendHandler(null);
  }, [promptExtend]);

  useEffect(() => {
    void (async () => {
      try {
        const cfg = await loadAuthConfig();
        setConfig(cfg);
        if (!cfg.enabled) {
          setUser({ userId: "demo", email: "demo@local" });
          return;
        }

        const code = new URLSearchParams(window.location.search).get("code");
        if (code) {
          clearSessionOnly();
          setSigningIn(true);
          await handleAuthCallback(cfg);
          setUser(await fetchMe());
          return;
        }

        if (getStoredTokens()) {
          setUser(await fetchMe());
          return;
        }
      } catch {
        clearTokens();
      } finally {
        setSigningIn(false);
        setReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!config?.enabled || !user) return;
    const check = () => {
      const ms = msUntilAccessTokenExpiry();
      if (ms != null && ms > 0 && ms < 5 * 60 * 1000 && criticalWorkRef.current) {
        setExtendOpen(true);
      }
    };
    check();
    const id = window.setInterval(check, 30_000);
    return () => window.clearInterval(id);
  }, [config, user]);

  const signIn = useCallback(() => { if (config) void login(config); }, [config]);
  const signUpFn = useCallback(() => { if (config) void signUp(config); }, [config]);
  const signOut = useCallback(() => {
    if (config?.enabled) logout(config);
    else setUser(null);
  }, [config]);

  return (
    <AuthContext.Provider value={{ ready, config, user, signingIn, signIn, signUp: signUpFn, signOut, setCriticalWork }}>
      {children}
      {extendOpen && config?.enabled && (
        <SessionExtendModal
          extending={extending}
          onExtend={() => void handleExtend()}
          onSignInLater={() => {
            finishExtend(false);
            setExtendOpen(false);
            signOut();
          }}
        />
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}
