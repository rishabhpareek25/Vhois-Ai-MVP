import { useCallback, useEffect, useRef, useState } from "react";
import { updateMomUserEdits } from "../api/client";
import type { MomUserEdits } from "../types/userEdits";
import {
  countMomUserEditChanges,
  normalizeMomUserEdits,
  stripEmptyMomEdits,
} from "../utils/userEditsUtils";
import type { ContentSaveStatus } from "../components/shared/ContentSaveBar";

const AUTO_SAVE_MS = 1500;

type Options = {
  jobId: string;
  versionId: string | null;
  enabled?: boolean;
  onSaved?: (mom: import("../types").MomContent) => void;
  onError?: (msg: string) => void;
};

export function useMomUserEditsSave({
  jobId,
  versionId,
  enabled = true,
  onSaved,
  onError,
}: Options) {
  const [userEdits, setUserEdits] = useState<MomUserEdits>({});
  const [savedEdits, setSavedEdits] = useState<MomUserEdits>({});
  const [saveStatus, setSaveStatus] = useState<ContentSaveStatus>("idle");
  const autoSaveRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveInFlightRef = useRef(false);

  const isDirty = enabled && countMomUserEditChanges(userEdits, savedEdits) > 0;

  const loadFromMom = useCallback((raw: unknown) => {
    const normalized = normalizeMomUserEdits(raw);
    setUserEdits(normalized);
    setSavedEdits(normalized);
    setSaveStatus("idle");
  }, []);

  const handleSave = useCallback(async () => {
    if (!enabled || !isDirty || saveInFlightRef.current) return;
    if (autoSaveRef.current) {
      clearTimeout(autoSaveRef.current);
      autoSaveRef.current = null;
    }
    saveInFlightRef.current = true;
    setSaveStatus("saving");
    try {
      const payload = stripEmptyMomEdits(userEdits);
      const res = await updateMomUserEdits(jobId, payload, versionId ?? undefined);
      const next = normalizeMomUserEdits(res.mom.user_edits);
      setUserEdits(next);
      setSavedEdits(next);
      setSaveStatus("saved");
      onSaved?.(res.mom);
      window.setTimeout(() => setSaveStatus("idle"), 2200);
    } catch (e) {
      setSaveStatus("error");
      onError?.(e instanceof Error ? e.message : "Failed to save");
    } finally {
      saveInFlightRef.current = false;
    }
  }, [enabled, isDirty, jobId, versionId, userEdits, onSaved, onError]);

  useEffect(() => {
    if (!enabled || !isDirty) {
      if (saveStatus === "dirty" || saveStatus === "error") setSaveStatus("idle");
      return;
    }
    setSaveStatus((s) => (s === "saving" || s === "saved" ? s : "dirty"));
    if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    autoSaveRef.current = setTimeout(() => {
      void handleSave();
    }, AUTO_SAVE_MS);
    return () => {
      if (autoSaveRef.current) clearTimeout(autoSaveRef.current);
    };
  }, [enabled, isDirty, userEdits, handleSave, saveStatus]);

  const patchUserEdits = useCallback((patch: Partial<MomUserEdits>) => {
    setUserEdits((prev) => ({ ...prev, ...patch }));
  }, []);

  return {
    userEdits,
    setUserEdits,
    patchUserEdits,
    loadFromMom,
    saveStatus,
    isDirty,
    handleSave,
  };
}
