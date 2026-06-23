import { useEffect } from "react";
import { useAuth } from "../auth/AuthProvider";
import { useCaptureSessionOptional } from "../context/CaptureSessionContext";
import { useLiveStreamActivityOptional } from "../context/LiveStreamActivityContext";

/** Marks active capture/upload work so session expiry prompts instead of hard logout. */
export function useSessionCritical(active?: boolean) {
  const { setCriticalWork } = useAuth();
  const capture = useCaptureSessionOptional();
  const live = useLiveStreamActivityOptional();

  const derivedActive =
    active ??
    (Boolean(
      capture &&
        (capture.activity.kind !== "idle" ||
          capture.pipeline.busy ||
          capture.isRecording ||
          capture.recordedBlob)
    ) ||
      Boolean(live && (live.activity.isStreaming || live.activity.isUploading)));

  useEffect(() => {
    setCriticalWork(derivedActive);
    return () => setCriticalWork(false);
  }, [derivedActive, setCriticalWork]);
}
