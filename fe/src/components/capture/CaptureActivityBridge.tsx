import { useEffect } from "react";
import type { AppView } from "../../constants";
import { useCaptureSession } from "../../context/CaptureSessionContext";
import { useLiveStreamActivity } from "../../context/LiveStreamActivityContext";
import { useSessionCritical } from "../../hooks/useSessionCritical";

export function CaptureActivityBridge({ onNavigate }: { onNavigate: (view: AppView) => void }) {
  const capture = useCaptureSession();
  const live = useLiveStreamActivity();

  useEffect(() => {
    capture.registerNavigate(onNavigate);
  }, [capture, onNavigate]);

  useEffect(() => {
    live.registerNavigate(onNavigate);
  }, [live, onNavigate]);

  useSessionCritical();

  return null;
}
