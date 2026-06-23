import { useState } from "react";
import type { Speaker, UnassignedRange } from "../../types/recording";
import { getSpeakerName, nextSpeakerId } from "../../utils/recordingAdapters";
import { IconPlay } from "../icons/Icons";
import { formatDuration, formatTime } from "../../utils/time";

type Props = {
  range: UnassignedRange | null;
  speakers: Speaker[];
  rosterIds: string[];
  onAssign: (rangeId: string, speakerId: string) => void;
  onAddSpeaker: () => void;
  onPlayRange: (start: number, end: number) => void;
};

function defaultSpeakerId(speakers: Speaker[], rosterIds: string[]): string {
  return speakers[0]?.id ?? rosterIds[0] ?? "";
}

export function UnassignedRegionPanel({
  range,
  speakers,
  rosterIds,
  onAssign,
  onAddSpeaker,
  onPlayRange,
}: Props) {
  const [speakerId, setSpeakerId] = useState(() => defaultSpeakerId(speakers, rosterIds));

  if (!range) {
    return (
      <div className="tx-inspector tx-inspector-empty">
        <p className="tx-inspector-title">Choose a segment</p>
        <p className="tx-inspector-hint">
          Select a transcript segment to inspect it, or drag on the waveform to mark a section of
          audio and assign it to a speaker.
        </p>
      </div>
    );
  }

  const dur = range.end - range.start;

  const handleAssign = () => {
    if (!speakerId) return;
    onAssign(range.id, speakerId);
  };

  const handleNewSpeaker = () => {
    const newId = nextSpeakerId(rosterIds);
    onAddSpeaker();
    setSpeakerId(newId);
    onAssign(range.id, newId);
  };

  return (
    <div className="tx-inspector tx-inspector-unassigned">
      <div className="tx-inspector-head">
        <span className="tx-inspector-id tx-unassigned-badge">Unassigned</span>
      </div>

      <p className="tx-inspector-unassigned-lead">
        You marked this section on the waveform. Assign it to an existing speaker or create a new one.
      </p>

      <dl className="tx-inspector-grid">
        <div>
          <dt>Start</dt>
          <dd>{formatTime(range.start)}</dd>
        </div>
        <div>
          <dt>End</dt>
          <dd>{formatTime(range.end)}</dd>
        </div>
        <div>
          <dt>Duration</dt>
          <dd>{formatDuration(dur)}</dd>
        </div>
      </dl>

      <div className="tx-inspector-field">
        <label htmlFor="unassigned-speaker">Assign to speaker</label>
        <select
          id="unassigned-speaker"
          value={speakerId}
          onChange={(e) => setSpeakerId(e.target.value)}
        >
          {speakers.map((sp) => (
            <option key={sp.id} value={sp.id}>
              {getSpeakerName(sp)}
            </option>
          ))}
          {!speakers.some((s) => s.id === speakerId) && speakerId ? (
            <option value={speakerId}>{speakerId.replace(/_/g, " ")}</option>
          ) : null}
        </select>
      </div>

      <div className="tx-inspector-actions">
        <button type="button" className="btn btn-sm" onClick={handleAssign} disabled={!speakerId}>
          Assign speaker
        </button>
        <button type="button" className="tx-inspector-btn" onClick={handleNewSpeaker}>
          + New speaker
        </button>
        <button type="button" className="tx-inspector-btn" onClick={() => onPlayRange(range.start, range.end)}>
          <IconPlay size={14} /> Play
        </button>
      </div>

      <p className="tx-inspector-split-hint">
        Tip: drag the hatched region onto a speaker chip below the waveform, or resize it on the
        timeline before assigning.
      </p>
    </div>
  );
}
