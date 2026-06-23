import type { ToastItem } from "../hooks/useToast";
import { Toast } from "./Toast";

type Props = {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
};

export function ToastHost({ toasts, onDismiss }: Props) {
  if (!toasts.length) return null;
  return (
    <div className="toast-stack" aria-live="polite" aria-relevant="additions">
      {toasts.map((t) => (
        <Toast key={t.id} message={t.message} kind={t.kind} onDismiss={() => onDismiss(t.id)} />
      ))}
    </div>
  );
}
