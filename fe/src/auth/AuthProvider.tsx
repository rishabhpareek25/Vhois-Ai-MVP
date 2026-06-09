import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  clearTokens,
  fetchMe,
  getAccessToken,
  getStoredTokens,
  handleAuthCallback,
  loadAuthConfig,
  login,
  logout,
  signUp,
  type AuthConfig,
  type AuthUser,
} from "./cognito";
import { setAccessTokenGetter } from "../api/client";

type Ctx = {
  ready: boolean;
  config: AuthConfig | null;
  user: AuthUser | null;
  signingIn: boolean;
  signIn: () => void;
  signUp: () => void;
  signOut: () => void;
};

const AuthContext = createContext<Ctx | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [config, setConfig] = useState<AuthConfig | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [signingIn, setSigningIn] = useState(() =>
    window.location.pathname.includes("/auth/callback") && new URLSearchParams(window.location.search).has("code")
  );

  useEffect(() => {
    setAccessTokenGetter(getAccessToken);
    void (async () => {
      try {
        const cfg = await loadAuthConfig();
        setConfig(cfg);
        if (!cfg.enabled) {
          setUser({ userId: "demo", email: "demo@local" });
          return;
        }
        if (getStoredTokens()) {
          setUser(await fetchMe());
          return;
        }
        const code = new URLSearchParams(window.location.search).get("code");
        if (code) {
          setSigningIn(true);
          await handleAuthCallback(cfg);
          setUser(await fetchMe());
        }
      } catch {
        if (!getStoredTokens()) clearTokens();
      } finally {
        setSigningIn(false);
        setReady(true);
      }
    })();
  }, []);

  const signIn = useCallback(() => { if (config) void login(config); }, [config]);
  const signUpFn = useCallback(() => { if (config) void signUp(config); }, [config]);
  const signOut = useCallback(() => {
    if (config?.enabled) logout(config);
    else setUser(null);
  }, [config]);

  return (
    <AuthContext.Provider value={{ ready, config, user, signingIn, signIn, signUp: signUpFn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth outside AuthProvider");
  return ctx;
}
