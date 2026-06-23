import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";
import type { AppView } from "../constants";

export type LiveStreamActivity = {
  isStreaming: boolean;
  isUploading: boolean;
  eventCount: number;
};

type LiveStreamActivityContextValue = {
  activity: LiveStreamActivity;
  setActivity: (patch: Partial<LiveStreamActivity>) => void;
  registerStop: (fn: (() => void) | null) => void;
  stopStreaming: () => void;
  registerNavigate: (fn: (view: AppView) => void) => void;
  goToLiveStream: () => void;
};

const LiveStreamActivityContext = createContext<LiveStreamActivityContextValue | null>(null);

export function LiveStreamActivityProvider({ children }: { children: ReactNode }) {
  const [activity, setActivityState] = useState<LiveStreamActivity>({
    isStreaming: false,
    isUploading: false,
    eventCount: 0,
  });
  const stopRef = useRef<(() => void) | null>(null);
  const navigateRef = useRef<((view: AppView) => void) | null>(null);

  const setActivity = useCallback((patch: Partial<LiveStreamActivity>) => {
    setActivityState((prev) => ({ ...prev, ...patch }));
  }, []);

  const registerStop = useCallback((fn: (() => void) | null) => {
    stopRef.current = fn;
  }, []);

  const stopStreaming = useCallback(() => {
    stopRef.current?.();
  }, []);

  const registerNavigate = useCallback((fn: (view: AppView) => void) => {
    navigateRef.current = fn;
  }, []);

  const goToLiveStream = useCallback(() => {
    navigateRef.current?.("live-stream");
  }, []);

  const value = useMemo(
    () => ({
      activity,
      setActivity,
      registerStop,
      stopStreaming,
      registerNavigate,
      goToLiveStream,
    }),
    [activity, setActivity, registerStop, stopStreaming, registerNavigate, goToLiveStream]
  );

  return (
    <LiveStreamActivityContext.Provider value={value}>{children}</LiveStreamActivityContext.Provider>
  );
}

export function useLiveStreamActivity() {
  const ctx = useContext(LiveStreamActivityContext);
  if (!ctx) throw new Error("useLiveStreamActivity must be used within LiveStreamActivityProvider");
  return ctx;
}

export function useLiveStreamActivityOptional() {
  return useContext(LiveStreamActivityContext);
}
