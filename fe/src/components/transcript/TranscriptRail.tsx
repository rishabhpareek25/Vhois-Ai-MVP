import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useLocalStorage } from "../../hooks/useLocalStorage";

const SPLIT_KEY = "vhois-tx-rail-split";
const DEFAULT_SPLIT = 50;
const MIN_SPLIT = 22;
const MAX_SPLIT = 78;

type Props = {
  inspector: ReactNode;
  speakers: ReactNode;
};

export function TranscriptRail({ inspector, speakers }: Props) {
  const railRef = useRef<HTMLElement>(null);
  const draggingRef = useRef(false);
  const [splitPct, setSplitPct] = useLocalStorage(SPLIT_KEY, DEFAULT_SPLIT);

  const clampSplit = useCallback(
    (value: number) => Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, value)),
    []
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!draggingRef.current || !railRef.current) return;
      const rect = railRef.current.getBoundingClientRect();
      const pct = ((e.clientY - rect.top) / rect.height) * 100;
      setSplitPct(clampSplit(pct));
    };

    const onUp = () => {
      draggingRef.current = false;
      document.body.classList.remove("tx-rail-split-dragging");
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [clampSplit, setSplitPct]);

  const onSplitterDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    document.body.classList.add("tx-rail-split-dragging");
    e.currentTarget.setPointerCapture(e.pointerId);
  }, []);

  return (
    <aside ref={railRef} className="tx-workspace-rail">
      <div className="tx-rail-panel tx-rail-inspector" style={{ flex: `0 0 ${splitPct}%` }}>
        {inspector}
      </div>
      <div
        className="tx-rail-splitter"
        role="separator"
        aria-orientation="horizontal"
        aria-valuenow={Math.round(splitPct)}
        aria-valuemin={MIN_SPLIT}
        aria-valuemax={MAX_SPLIT}
        aria-label="Resize segment and speaker panels"
        onPointerDown={onSplitterDown}
      />
      <div className="tx-rail-panel tx-rail-speakers">{speakers}</div>
    </aside>
  );
}
