import { useEffect, useRef, type RefObject } from "react";
import type RegionsPlugin from "wavesurfer.js/dist/plugins/regions.esm.js";
import type { Region } from "wavesurfer.js/dist/plugins/regions.js";
import type { TranscriptSegment, UnassignedRange } from "../types/recording";
import { UNASSIGNED_MIN_GAP, isUnassignedRangeId } from "../utils/recordingAdapters";
import { getSpeakerColor, speakerRegionStyle } from "../utils/speakerColors";

const TIME_EPS = 0.001;
const DRAG_SELECT_ID = "__drag_select__";
const UNASSIGNED_COLOR = "rgba(100, 116, 139, 0.28)";
const UNASSIGNED_BORDER = "rgba(100, 116, 139, 0.72)";

export type WaveformRegionHandlers = {
  onSelectSegment: (id: string) => void;
  onSelectUnassigned: (id: string) => void;
  onUnassignedRangeChange: (id: string, start: number, end: number) => void;
  onAddManualUnassigned: (range: UnassignedRange) => void;
  onAssignDropTarget: (speakerId: string | null) => void;
  onAssignUnassignedDrop: (rangeId: string, speakerId: string) => void;
};

type SelectionState = {
  selectedSegmentId: string | null;
  selectedUnassignedId: string | null;
  activeSegmentId: string | null;
};

function timesDiffer(a: number, b: number): boolean {
  return Math.abs(a - b) > TIME_EPS;
}

function applyUnassignedStyle(region: Region, selected: boolean) {
  if (!region.element) return;
  region.element.classList.add("tx-unassigned-wave-region");
  region.element.style.border = `1px dashed ${UNASSIGNED_BORDER}`;
  region.element.style.boxShadow = selected
    ? `0 0 0 2px ${UNASSIGNED_BORDER}, 0 0 14px rgba(100,116,139,0.35)`
    : "";
  region.element.style.opacity = selected ? "1" : "0.92";
}

function applySegmentStyle(
  region: Region,
  color: string,
  selected: boolean,
  active: boolean
) {
  if (!region.element) return;
  Object.assign(region.element.style, speakerRegionStyle(color, selected || active));
}

function bindUnassignedListeners(
  region: Region,
  handlers: RefObject<WaveformRegionHandlers>,
  interactingIdRef: RefObject<string | null>,
  draggingIdRef: RefObject<string | null>
) {
  region.on("click", (e) => {
    e.stopPropagation();
    handlers.current.onSelectUnassigned(region.id);
  });
  region.on("update", () => {
    interactingIdRef.current = region.id;
    draggingIdRef.current = region.id;
  });
  region.on("update-end", () => {
    interactingIdRef.current = null;
    handlers.current.onUnassignedRangeChange(region.id, region.start, region.end);
  });
}

function bindSegmentListeners(region: Region, handlers: RefObject<WaveformRegionHandlers>) {
  region.on("click", () => handlers.current.onSelectSegment(region.id));
}

export function useWaveformRegionSync(
  regionsRef: RefObject<ReturnType<typeof RegionsPlugin.create> | null>,
  waveReady: boolean,
  segments: TranscriptSegment[],
  unassignedRanges: UnassignedRange[],
  selection: SelectionState,
  handlersRef: RefObject<WaveformRegionHandlers>
) {
  const interactingRegionIdRef = useRef<string | null>(null);
  const draggingUnassignedRef = useRef<string | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number } | null>(null);
  const wiredRegionIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!waveReady) wiredRegionIdsRef.current.clear();
  }, [waveReady]);

  // Incremental region sync — never wipe all regions while the user is dragging.
  useEffect(() => {
    const regions = regionsRef.current;
    if (!regions || !waveReady) return;
    if (interactingRegionIdRef.current) return;

    const desiredIds = new Set([
      ...unassignedRanges.map((g) => g.id),
      ...segments.map((s) => s.id),
    ]);

    for (const region of regions.getRegions()) {
      if (region.id === DRAG_SELECT_ID || desiredIds.has(region.id)) continue;
      wiredRegionIdsRef.current.delete(region.id);
      region.remove();
    }

    const existing = new Map(regions.getRegions().map((r) => [r.id, r]));

    for (const gap of unassignedRanges) {
      let region = existing.get(gap.id);
      if (region) {
        if (timesDiffer(region.start, gap.start) || timesDiffer(region.end, gap.end)) {
          region.setOptions({ start: gap.start, end: gap.end });
        }
      } else {
        region = regions.addRegion({
          id: gap.id,
          start: gap.start,
          end: gap.end,
          color: UNASSIGNED_COLOR,
          drag: true,
          resize: true,
          minLength: UNASSIGNED_MIN_GAP,
        });
        if (region && !wiredRegionIdsRef.current.has(gap.id)) {
          wiredRegionIdsRef.current.add(gap.id);
          bindUnassignedListeners(region, handlersRef, interactingRegionIdRef, draggingUnassignedRef);
          region.once("remove", () => wiredRegionIdsRef.current.delete(gap.id));
        }
      }
      if (region) {
        applyUnassignedStyle(region, selection.selectedUnassignedId === gap.id);
      }
    }

    for (const seg of segments) {
      const color = getSpeakerColor(seg.speakerId);
      let region = existing.get(seg.id);
      if (region) {
        if (timesDiffer(region.start, seg.start) || timesDiffer(region.end, seg.end)) {
          region.setOptions({ start: seg.start, end: seg.end, color: `${color}33` });
        }
      } else {
        region = regions.addRegion({
          id: seg.id,
          start: seg.start,
          end: seg.end,
          color: `${color}33`,
          drag: false,
          resize: false,
        });
        if (region && !wiredRegionIdsRef.current.has(seg.id)) {
          wiredRegionIdsRef.current.add(seg.id);
          bindSegmentListeners(region, handlersRef);
          region.once("remove", () => wiredRegionIdsRef.current.delete(seg.id));
        }
      }
      if (region?.element) {
        region.element.style.border = `1px solid ${color}66`;
        applySegmentStyle(
          region,
          color,
          selection.selectedSegmentId === seg.id,
          selection.activeSegmentId === seg.id
        );
      }
    }
  }, [
    regionsRef,
    waveReady,
    segments,
    unassignedRanges,
    selection.selectedSegmentId,
    selection.selectedUnassignedId,
    selection.activeSegmentId,
    handlersRef,
  ]);

  // Drag-to-speaker: document-level pointer tracking (stable listener, refs for handlers).
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      lastPointerRef.current = { x: e.clientX, y: e.clientY };
      if (!draggingUnassignedRef.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const chip = el?.closest("[data-speaker-drop-id]") as HTMLElement | null;
      handlersRef.current.onAssignDropTarget(chip?.dataset.speakerDropId ?? null);
    };

    const onUp = () => {
      const rangeId = draggingUnassignedRef.current;
      draggingUnassignedRef.current = null;
      handlersRef.current.onAssignDropTarget(null);
      if (!rangeId) return;

      const pos = lastPointerRef.current;
      if (!pos) return;
      const el = document.elementFromPoint(pos.x, pos.y);
      const chip = el?.closest("[data-speaker-drop-id]") as HTMLElement | null;
      const speakerId = chip?.dataset.speakerDropId;
      if (speakerId) handlersRef.current.onAssignUnassignedDrop(rangeId, speakerId);
    };

    document.addEventListener("pointermove", onMove);
    document.addEventListener("pointerup", onUp);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", onUp);
    };
  }, [handlersRef]);

  return { interactingRegionIdRef, wiredRegionIdsRef };
}

export function setupDragSelection(
  regions: ReturnType<typeof RegionsPlugin.create>,
  handlersRef: RefObject<WaveformRegionHandlers>,
  draftPrefix: string
): () => void {
  const disableDragSelect = regions.enableDragSelection(
    {
      id: DRAG_SELECT_ID,
      color: UNASSIGNED_COLOR,
      drag: true,
      resize: true,
      minLength: UNASSIGNED_MIN_GAP,
    },
    4
  );

  const unsub = regions.on("region-created", (region) => {
    if (region.id !== DRAG_SELECT_ID) return;
    const id = `${draftPrefix}${Date.now()}-${Math.round(region.start * 1000)}`;
    handlersRef.current.onAddManualUnassigned({
      id,
      start: region.start,
      end: region.end,
    });
    handlersRef.current.onSelectUnassigned(id);
    region.remove();
  });

  return () => {
    unsub();
    disableDragSelect();
  };
}

export { DRAG_SELECT_ID, isUnassignedRangeId };
