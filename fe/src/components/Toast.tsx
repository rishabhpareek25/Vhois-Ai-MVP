import { useEffect } from "react";
import type { ToastKind } from "../hooks/useToast";

type Props = {
  message: string;
  onDismiss: () => void;
  kind?: ToastKind;
  ms?: number;
};

export function Toast({ message, onDismiss, kind = "info", ms = 4200 }: Props) {
  useEffect(() => {
    const t = window.setTimeout(onDismiss, ms);
    return () => window.clearTimeout(t);
  }, [message, ms, onDismiss]);

  return (
    <div className={`toast toast-${kind}`} role="alert">
      <span className="toast-msg">{message}</span>
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss">
        ×
      </button>
    </div>
  );
}
