import { IconCheck } from "../icons/Icons";
import type { Speaker } from "../../types/recording";
import {
  defaultSpeakerLabel,
  getSpeakerName,
} from "../../utils/recordingAdapters";
import { formatDuration } from "../../utils/time";

export type SpeakerSaveStatus = "idle" | "saving" | "saved" | "error";

type Props = {
  speakers: Speaker[];
  speakerNames: Record<string, string>;
  originalNames: Record<string, string>;
  talkTimes: Record<string, number>;
  activeSpeakerId: string | null;
  saveStatus: SpeakerSaveStatus;
  saving?: boolean;
  onNameChange: (speakerId: string, name: string) => void;
  onSaveAll: () => void;
  onReset: (speakerId: string) => void;
  onFocusSpeaker: (speakerId: string | null) => void;
  onAddSpeaker?: () => void;
  onDeleteSpeaker?: (speakerId: string) => void;
};

export function SpeakerNamesPanel({
  speakers,
  speakerNames,
  originalNames,
  talkTimes,
  activeSpeakerId,
  saveStatus,
  saving,
  onNameChange,
  onSaveAll,
  onReset,
  onFocusSpeaker,
  onAddSpeaker,
  onDeleteSpeaker,
}: Props) {
  const hasChanges = speakers.some(
    (sp) => (speakerNames[sp.id] ?? "").trim() !== (originalNames[sp.id] ?? "").trim()
  );

  if (!speakers.length) {
    return (
      <div className="tx-speaker-names tx-speaker-names-empty">
        <p className="tx-speaker-names-empty-title">No speakers detected</p>
        <p className="tx-speaker-names-empty-hint">
          Once diarization is complete, detected voices will appear here.
        </p>
      </div>
    );
  }

  return (
    <div className="tx-speaker-names">
      <div className="tx-speaker-names-head">
        <div>
          <h3 className="tx-speaker-names-title">Speaker Names</h3>
          <p className="tx-speaker-names-sub">Name detected voices and sync them across the transcript.</p>
        </div>
        <div className="tx-speaker-names-head-actions">
          {onAddSpeaker && (
            <button type="button" className="btn btn-sm btn-ghost tx-speaker-add" onClick={onAddSpeaker}>
              + Add speaker
            </button>
          )}
          {saveStatus === "saved" && <span className="tx-speaker-names-status ok">Saved</span>}
          {saveStatus === "error" && (
            <span className="tx-speaker-names-status err">Could not save speaker names</span>
          )}
          <button
            type="button"
            className="btn btn-sm tx-speaker-names-save"
            disabled={saving || (!hasChanges && saveStatus !== "error")}
            onClick={onSaveAll}
          >
            {saving || saveStatus === "saving" ? "Saving…" : "Save all"}
          </button>
        </div>
      </div>

      <div className="tx-speaker-names-list">
        {speakers.map((sp, idx) => {
          const detected = defaultSpeakerLabel(sp.id);
          const value = speakerNames[sp.id] ?? "";
          const talkSec = talkTimes[sp.id] ?? 0;
          const focused = activeSpeakerId === sp.id;
          const hasCustomName = Boolean(value.trim());
          const canReset = value.trim() !== (originalNames[sp.id] ?? "").trim();

          const canDelete = sp.segmentCount === 0 && onDeleteSpeaker;

          return (
            <article
              key={sp.id}
              className={`tx-speaker-card ${focused ? "focused" : ""}`}
              style={{ ["--sp-color" as string]: sp.color }}
            >
              <div className="tx-speaker-card-top">
                <div className="tx-speaker-card-id">
                  <span className="tx-speaker-card-dot" aria-hidden />
                  <span className="tx-speaker-card-label">{detected || `Speaker ${idx + 1}`}</span>
                </div>
                <div className="tx-speaker-card-meta">
                  <span>{sp.segmentCount} segment{sp.segmentCount === 1 ? "" : "s"}</span>
                  {talkSec > 0 && <span>{formatDuration(talkSec)} talk time</span>}
                </div>
              </div>

              <div className="tx-speaker-card-input-row">
                <input
                  type="text"
                  className="tx-speaker-card-input"
                  value={value}
                  placeholder="Enter speaker name…"
                  aria-label={`Name for ${detected}`}
                  onChange={(e) => onNameChange(sp.id, e.target.value)}
                />
                <div className="tx-speaker-card-actions">
                  <button
                    type="button"
                    className={`tx-speaker-card-act ${focused ? "active" : ""}`}
                    title={focused ? "Show all speakers" : "Focus this speaker"}
                    aria-label={focused ? "Clear speaker filter" : `Focus ${getSpeakerName(sp)}`}
                    onClick={() => onFocusSpeaker(focused ? null : sp.id)}
                  >
                    ◎
                  </button>
                  {canReset && (
                    <button
                      type="button"
                      className="tx-speaker-card-act"
                      title="Reset name"
                      aria-label={`Reset name for ${detected}`}
                      onClick={() => onReset(sp.id)}
                    >
                      ↺
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      className="tx-speaker-card-act tx-speaker-card-del"
                      title="Remove speaker"
                      aria-label={`Remove ${detected}`}
                      onClick={() => onDeleteSpeaker(sp.id)}
                    >
                      ×
                    </button>
                  )}
                  {hasCustomName && !canReset && (
                    <span className="tx-speaker-card-saved" aria-label="Saved">
                      <IconCheck size={12} />
                    </span>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
