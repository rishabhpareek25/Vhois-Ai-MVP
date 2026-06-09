import { useEffect } from "react";

type Props = { message: string; onDismiss: () => void; ms?: number };

export function Toast({ message, onDismiss, ms = 2500 }: Props) {
  useEffect(() => {
    const t = setTimeout(onDismiss, ms);
    return () => clearTimeout(t);
  }, [message, ms, onDismiss]);

  return (
    <div className="toast" role="alert">
      <span className="toast-msg">{message}</span>
      <button type="button" className="toast-close" onClick={onDismiss} aria-label="Dismiss">×</button>
    </div>
  );
}
