import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { getFeatureAccess, unlockFeature, updateFeatureEnabled } from "../api/client";
import { useAuth } from "../auth/AuthProvider";

export type FeatureGate = {
  locked: boolean;
  unlocked: boolean;
  enabled: boolean;
};

export type FeatureAccessState = {
  unlockVersion: number;
  liveStream: FeatureGate;
  googleMeet: FeatureGate;
  loading: boolean;
  refresh: () => Promise<void>;
  unlock: (feature: "live_stream" | "google_meet", code: string) => Promise<void>;
  setEnabled: (feature: "live_stream" | "google_meet", enabled: boolean) => Promise<void>;
};

const DEFAULT_GATE: FeatureGate = { locked: true, unlocked: false, enabled: false };

const FeatureAccessContext = createContext<FeatureAccessState | null>(null);

export function FeatureAccessProvider({ children }: { children: ReactNode }) {
  const { ready, user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [unlockVersion, setUnlockVersion] = useState(1);
  const [liveStream, setLiveStream] = useState<FeatureGate>(DEFAULT_GATE);
  const [googleMeet, setGoogleMeet] = useState<FeatureGate>(DEFAULT_GATE);

  const apply = useCallback((data: Awaited<ReturnType<typeof getFeatureAccess>>) => {
    setUnlockVersion(data.unlockVersion);
    setLiveStream(data.liveStream);
    setGoogleMeet(data.googleMeet);
  }, []);

  const refresh = useCallback(async () => {
    if (!ready) return;
    setLoading(true);
    try {
      apply(await getFeatureAccess());
    } catch {
      setLiveStream(DEFAULT_GATE);
      setGoogleMeet(DEFAULT_GATE);
    } finally {
      setLoading(false);
    }
  }, [ready, apply]);

  useEffect(() => {
    void refresh();
  }, [refresh, user?.userId]);

  const unlock = useCallback(
    async (feature: "live_stream" | "google_meet", code: string) => {
      apply(await unlockFeature(feature, code));
    },
    [apply]
  );

  const setEnabled = useCallback(
    async (feature: "live_stream" | "google_meet", enabled: boolean) => {
      apply(await updateFeatureEnabled(feature, enabled));
    },
    [apply]
  );

  const value = useMemo(
    () => ({ unlockVersion, liveStream, googleMeet, loading, refresh, unlock, setEnabled }),
    [unlockVersion, liveStream, googleMeet, loading, refresh, unlock, setEnabled]
  );

  return <FeatureAccessContext.Provider value={value}>{children}</FeatureAccessContext.Provider>;
}

export function useFeatureAccess() {
  const ctx = useContext(FeatureAccessContext);
  if (!ctx) throw new Error("useFeatureAccess requires FeatureAccessProvider");
  return ctx;
}
