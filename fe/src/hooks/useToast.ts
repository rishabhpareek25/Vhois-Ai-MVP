import { useCallback, useState } from "react";

export type ToastKind = "success" | "error" | "info";

export type ToastItem = {
  id: string;
  message: string;
  kind: ToastKind;
};

const DEFAULT_MS = 4200;

export function useToast() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (message: string, kind: ToastKind = "info", ms = DEFAULT_MS) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev, { id, message, kind }]);
      window.setTimeout(() => dismiss(id), ms);
      return id;
    },
    [dismiss]
  );

  const success = useCallback((message: string) => push(message, "success"), [push]);
  const error = useCallback((message: string) => push(message, "error", 5500), [push]);
  const info = useCallback((message: string) => push(message, "info"), [push]);

  return { toasts, dismiss, push, success, error, info };
}
