import { useEffect, useState } from "react";
import type { Speaker, TranscriptSegment } from "../../types/recording";
import { getSpeakerName, canSplitSegmentAt } from "../../utils/recordingAdapters";
import { IconCopy, IconPlay, IconScissors } from "../icons/Icons";
import { getSpeakerColor, speakerChipStyle } from "../../utils/speakerColors";
import { formatTime, formatDuration } from "../../utils/time";
import { copyText } from "../../utils/export";

type Props = {
  selectedSegment: TranscriptSegment | null;
  speakers: Speaker[];
  currentTime: number;
  onAssignSpeaker: (segmentId: string, speakerId: string) => void;
  onPlaySegment: (segmentId: string) => void;
  onUpdateText: (segmentId: string, text: string) => void;
  onSplitAtPlayhead: () => void;
};

export function SegmentInfoPanel({
  selectedSegment,
  speakers,
  currentTime,
  onAssignSpeaker,
  onPlaySegment,
  onUpdateText,
  onSplitAtPlayhead,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState("");

  useEffect(() => {
    setEditing(false);
    setEditText(selectedSegment?.text ?? "");
  }, [selectedSegment?.id, selectedSegment?.text]);

  if (!selectedSegment) {
    return (
      <div className="tx-inspector tx-inspector-empty">
        <p className="tx-inspector-title">Choose a segment</p>
        <p className="tx-inspector-hint">
          Select a waveform or transcript segment to inspect it, or drag on the waveform to mark audio
          and assign a speaker.
        </p>
      </div>
    );
  }

  const color = getSpeakerColor(selectedSegment.speakerId);
  const dur = selectedSegment.end - selectedSegment.start;
  const idx = selectedSegment.id.split("-").pop();
  const canSplit = canSplitSegmentAt(selectedSegment, currentTime);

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

      <div className="tx-inspector-split">
        <button
          type="button"
          className={`tx-inspector-split-btn ${canSplit ? "" : "disabled"}`}
          disabled={!canSplit}
          title={canSplit ? `Split at ${formatTime(currentTime)}` : "Scrub inside this segment to split"}
          aria-label={canSplit ? `Split segment at ${formatTime(currentTime)}` : "Scrub inside segment to split"}
          onClick={onSplitAtPlayhead}
        >
          <IconScissors size={15} />
          <span>Split at {formatTime(currentTime)}</span>
        </button>
        <p className="tx-inspector-split-hint">
          {canSplit
            ? "Cut here to assign a different speaker to the next part."
            : "Scrub the waveform to the turn point, then split."}
        </p>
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
