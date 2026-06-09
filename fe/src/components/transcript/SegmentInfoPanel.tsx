import { useState } from "react";
import { IconCopy, IconPlay } from "../icons/Icons";
import type { Speaker, TranscriptSegment } from "../../types/recording";
import { getSpeakerName } from "../../utils/recordingAdapters";
import { getSpeakerColor, speakerChipStyle } from "../../utils/speakerColors";
import { formatTime, formatDuration } from "../../utils/time";
import { copyText } from "../../utils/export";

type Props = {
  selectedSegment: TranscriptSegment | null;
  speakers: Speaker[];
  onAssignSpeaker: (segmentId: string, speakerId: string) => void;
  onPlaySegment: (segmentId: string) => void;
  onUpdateText: (segmentId: string, text: string) => void;
};

export function SegmentInfoPanel({
  selectedSegment,
  speakers,
  onAssignSpeaker,
  onPlaySegment,
  onUpdateText,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");

  if (!selectedSegment) {
    return (
      <div className="tx-inspector tx-inspector-empty">
        <p className="tx-inspector-title">Choose a segment</p>
        <p className="tx-inspector-hint">
          Select any waveform or transcript segment to inspect timing, speaker, and text.
        </p>
      </div>
    );
  }

  const color = getSpeakerColor(selectedSegment.speakerId);
  const dur = selectedSegment.end - selectedSegment.start;
  const idx = selectedSegment.id.split("-").pop();

  const startEdit = () => {
    setEditText(selectedSegment.text);
    setEditing(true);
  };

  const saveEdit = () => {
    onUpdateText(selectedSegment.id, editText.trim());
    setEditing(false);
  };

  return (
    <div className="tx-inspector">
      <div className="tx-inspector-head">
        <span className="tx-inspector-id">#{idx ?? "—"}</span>
        <span className="tx-inspector-speaker-badge" style={speakerChipStyle(color)}>
          {selectedSegment.speakerLabel}
        </span>
      </div>

      <dl className="tx-inspector-grid">
        <div>
          <dt>Start</dt>
          <dd>{selectedSegment.startLabel || formatTime(selectedSegment.start)}</dd>
        </div>
        <div>
          <dt>End</dt>
          <dd>{selectedSegment.endLabel || formatTime(selectedSegment.end)}</dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd>{formatDuration(dur)}</dd>
        </div>
      </dl>

      <div className="tx-inspector-field">
        <label htmlFor="seg-speaker">Speaker</label>
        <select
          id="seg-speaker"
          value={selectedSegment.speakerId}
          onChange={(e) => onAssignSpeaker(selectedSegment.id, e.target.value)}
        >
          {speakers.map((sp) => (
            <option key={sp.id} value={sp.id}>
              {getSpeakerName(sp)}
            </option>
          ))}
        </select>
      </div>

      <div className="tx-inspector-field">
        <label>Transcript</label>
        {editing ? (
          <>
            <textarea className="tx-inspector-textarea" rows={4} value={editText} onChange={(e) => setEditText(e.target.value)} />
            <div className="tx-inspector-edit-actions">
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-sm" onClick={saveEdit}>
                Save
              </button>
            </div>
          </>
        ) : (
          <p className="tx-inspector-text">{selectedSegment.text}</p>
        )}
      </div>

      <div className="tx-inspector-actions">
        <button type="button" className="tx-inspector-btn" onClick={() => onPlaySegment(selectedSegment.id)}>
          <IconPlay size={14} /> Play
        </button>
        <button type="button" className="tx-inspector-btn" onClick={() => void copyText(selectedSegment.text)}>
          <IconCopy size={14} /> Copy
        </button>
        {!editing && (
          <button type="button" className="tx-inspector-btn" onClick={startEdit}>
            Edit
          </button>
        )}
      </div>
    </div>
  );
}
