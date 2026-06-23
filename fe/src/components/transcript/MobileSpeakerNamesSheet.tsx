import { IconX } from "../icons/Icons";
import { SpeakerNamesPanel, type SpeakerSaveStatus } from "./SpeakerNamesPanel";
import type { Speaker } from "../../types/recording";

type Props = {
  open: boolean;
  onClose: () => void;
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

export function MobileSpeakerNamesSheet({
  open,
  onClose,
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
  if (!open) return null;

  const hasChanges = speakers.some(
    (sp) => (speakerNames[sp.id] ?? "").trim() !== (originalNames[sp.id] ?? "").trim()
  );

  return (
    <div className="tx-sheet-backdrop" onClick={onClose} role="presentation">
      <div className="tx-sheet tx-sheet-speakers" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Speaker names">
        <div className="tx-sheet-handle" aria-hidden />
        <div className="tx-sheet-head">
          <h3>Speaker Names</h3>
          <button type="button" className="tx-sheet-close" aria-label="Close" onClick={onClose}>
            <IconX size={18} />
          </button>
        </div>
        <div className="tx-sheet-body tx-sheet-body-speakers">
          <SpeakerNamesPanel
            speakers={speakers}
            speakerNames={speakerNames}
            originalNames={originalNames}
            talkTimes={talkTimes}
            activeSpeakerId={activeSpeakerId}
            saveStatus={saveStatus}
            saving={saving}
            onNameChange={onNameChange}
            onSaveAll={onSaveAll}
            onReset={onReset}
            onFocusSpeaker={onFocusSpeaker}
            onAddSpeaker={onAddSpeaker}
            onDeleteSpeaker={onDeleteSpeaker}
          />
        </div>
        <div className="tx-sheet-foot">
          {saveStatus === "saved" && <span className="tx-speaker-names-status ok">Saved</span>}
          {saveStatus === "error" && (
            <span className="tx-speaker-names-status err">Could not save speaker names</span>
          )}
          <button
            type="button"
            className="btn btn-primary btn-block"
            disabled={saving || (!hasChanges && saveStatus !== "error")}
            onClick={onSaveAll}
          >
            {saving || saveStatus === "saving" ? "Saving…" : "Save all"}
          </button>
        </div>
      </div>
    </div>
  );
}
