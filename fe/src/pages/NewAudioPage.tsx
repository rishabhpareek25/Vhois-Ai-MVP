import { useEffect, useRef, useState } from "react";
import { WaveformBars } from "../components/effects/WaveformBars";
import { IconChevronLeft, IconChevronRight, IconFileAudio, IconMic, IconRecord, IconStop, IconUpload } from "../components/icons/Icons";
import { LANGUAGES, type SpeakerMode } from "../constants";
import { useJobPipeline } from "../hooks/useJobPipeline";
import { useAudioRecorder } from "../hooks/useAudioRecorder";
import { useIsMobile } from "../hooks/useIsMobile";
import { formatBytes, formatDateTime, formatDuration, getAudioDuration } from "../utils/audio";
import { statusBadgeClass } from "../utils/helpers";

type Props = {
  onBack: () => void;
  onComplete: (jobId: string, meta: { fileName: string; language: string }) => void;
};
type Mode = "record" | "upload";

const SPEAKER_MODES: { id: SpeakerMode; label: string; hint: string }[] = [
  { id: "auto", label: "Auto-detect", hint: "Best for most meetings" },
  { id: "exact", label: "Exact count", hint: "You know how many spoke" },
  { id: "range", label: "Range", hint: "Estimate min–max speakers" },
];

export function NewAudioPage({ onBack, onComplete }: Props) {
  const mobile = useIsMobile();
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<Mode>(mobile ? "record" : "upload");
  const [dragOver, setDragOver] = useState(false);
  const [language, setLanguage] = useState("en");
  const [speakerMode, setSpeakerMode] = useState<SpeakerMode>("auto");
  const [numSpeakers, setNumSpeakers] = useState(2);
  const [minSpeakers, setMinSpeakers] = useState(2);
  const [maxSpeakers, setMaxSpeakers] = useState(8);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileDuration, setFileDuration] = useState<number | null>(null);
  const [pickedAt, setPickedAt] = useState("");

  const pipeline = useJobPipeline();
  const recorder = useAudioRecorder();
  const busy = pipeline.busy || recorder.isRecording;

  useEffect(() => {
    if (mobile) setMode("record");
  }, [mobile]);

  const params = {
    language,
    speakerMode,
    ...(speakerMode === "exact" ? { numSpeakers } : {}),
    ...(speakerMode === "range" ? { minSpeakers, maxSpeakers } : {}),
  };

  useEffect(() => {
    if (!selectedFile) { setFileDuration(null); setPickedAt(""); return; }
    setPickedAt(new Date().toISOString());
    void getAudioDuration(selectedFile).then(setFileDuration);
  }, [selectedFile]);

  const switchMode = (next: Mode) => {
    if (busy) return;
    setMode(next);
    pipeline.reset();
    if (next === "upload") recorder.clearRecording();
    else setSelectedFile(null);
  };

  const pickFile = (file: File | null) => {
    pipeline.setErrorMessage("");
    setSelectedFile(file);
  };

  const onFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    pickFile(e.target.files?.[0] ?? null);
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (busy) return;
    const file = e.dataTransfer.files?.[0];
    if (file?.type.startsWith("audio/")) pickFile(file);
  };

  const processFile = async (file: File) => {
    try {
      const id = await pipeline.runUpload(file, params);
      onComplete(id, { fileName: file.name, language });
    } catch { /* pipeline */ }
  };

  const showError = pipeline.errorMessage && !pipeline.busy;
  const readyToProcess =
    mode === "upload" ? Boolean(selectedFile) : Boolean(recorder.recordedBlob && !recorder.isRecording);

  const timerDisplay = recorder.isRecording
    ? formatDuration(recorder.elapsedSec)
    : recorder.recordedBlob
      ? formatDuration(recorder.durationSec ?? 0)
      : "0:00";

  return (
    <div className="cap-page">
      <header className="cap-header">
        <button type="button" className="back-link" onClick={onBack}>
          <IconChevronLeft size={14} /> Library
        </button>
      </header>

      <div className={`cap-workspace${pipeline.busy ? " cap-workspace-processing" : ""}`}>
        {!pipeline.busy && (
          <aside className="cap-config">
            <div className="cap-config-head">
              <span className="cap-config-step">1</span>
              <div>
                <h2 className="cap-config-title">Configure</h2>
                <p className="cap-config-sub">Language &amp; speaker setup</p>
              </div>
            </div>

            <div className="cap-config-block">
              <label className="cap-config-label" htmlFor="language">Language</label>
              <select id="language" className="cap-config-select" value={language} disabled={busy} onChange={(e) => setLanguage(e.target.value)}>
                {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
              </select>
            </div>

            <div className="cap-config-block">
              <label className="cap-config-label">Speakers <span className="cap-required">Required</span></label>
              <div className="cap-speaker-modes" role="radiogroup" aria-label="Speaker detection">
                {SPEAKER_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    role="radio"
                    aria-checked={speakerMode === m.id}
                    className={`cap-speaker-mode ${speakerMode === m.id ? "active" : ""}`}
                    disabled={busy}
                    onClick={() => setSpeakerMode(m.id)}
                  >
                    <span className="cap-speaker-mode-text">
                      <strong>{m.label}</strong>
                      <span>{m.hint}</span>
                    </span>
                    <span className="cap-speaker-mode-dot" aria-hidden />
                  </button>
                ))}
              </div>

              {speakerMode === "exact" && (
                <div className="cap-speaker-detail">
                  <label htmlFor="numSpeakers">How many speakers?</label>
                  <input id="numSpeakers" type="number" min={1} max={20} value={numSpeakers} disabled={busy} onChange={(e) => setNumSpeakers(Number(e.target.value))} />
                </div>
              )}

              {speakerMode === "range" && (
                <div className="cap-speaker-detail cap-speaker-range">
                  <div>
                    <label htmlFor="minSpeakers">Min</label>
                    <input id="minSpeakers" type="number" min={1} max={20} value={minSpeakers} disabled={busy} onChange={(e) => setMinSpeakers(Number(e.target.value))} />
                  </div>
                  <div>
                    <label htmlFor="maxSpeakers">Max</label>
                    <input id="maxSpeakers" type="number" min={1} max={30} value={maxSpeakers} disabled={busy} onChange={(e) => setMaxSpeakers(Number(e.target.value))} />
                  </div>
                </div>
              )}
            </div>

            <p className="cap-config-foot">Speaker settings drive diarization — who said what in your transcript.</p>
          </aside>
        )}

        <div className="cap-main">
          {!pipeline.busy && (
            <div className="cap-main-head">
              <div className="cap-main-head-copy">
                <span className="cap-config-step">2</span>
                <div>
                  <h2 className="cap-config-title">Add audio</h2>
                  <p className="cap-config-sub">Record live or upload a file</p>
                </div>
              </div>
              <div className="cap-mode" role="tablist" aria-label="Input mode">
                <button type="button" role="tab" aria-selected={mode === "record"} className={`cap-mode-btn ${mode === "record" ? "active" : ""}`} disabled={busy} onClick={() => switchMode("record")}>
                  <IconMic size={16} /> Record
                </button>
                <button type="button" role="tab" aria-selected={mode === "upload"} className={`cap-mode-btn ${mode === "upload" ? "active" : ""}`} disabled={busy} onClick={() => switchMode("upload")}>
                  <IconUpload size={16} /> Upload
                </button>
              </div>
            </div>
          )}

          <div className="cap-stage">
            {pipeline.busy && (
              <div className="cap-processing">
                <div className="loader-ring cap-processing-ring" />
                <span className={`status-badge ${statusBadgeClass(pipeline.status)}`}>{pipeline.status.replace(/_/g, " ")}</span>
                <p className="cap-processing-msg">{pipeline.progressMessage}</p>
                <div className="cap-progress"><div className="cap-progress-fill" /></div>
              </div>
            )}

            {!pipeline.busy && mode === "record" && (
              <div className={`cap-record ${recorder.isRecording ? "cap-record-live" : ""}`}>
                <div className="cap-record-visual">
                  {recorder.isRecording && <span className="cap-live-dot" aria-hidden />}
                  <div className={`cap-timer ${recorder.isRecording ? "live" : recorder.recordedBlob ? "done" : ""}`}>
                    {timerDisplay}
                  </div>
                  <WaveformBars active={recorder.isRecording} large />
                </div>
                <p className="cap-record-hint">
                  {recorder.isRecording
                    ? "Listening — stop when you're done"
                    : recorder.recordedBlob
                      ? `${formatBytes(recorder.recordedBlob.size)} · ready to transcribe`
                      : "Hit start and speak naturally"}
                </p>
              </div>
            )}

            {!pipeline.busy && mode === "upload" && (
              <>
                <input ref={fileRef} id="audioFile" type="file" accept="audio/*" hidden disabled={busy} onChange={onFileInput} />
                {!selectedFile ? (
                  <label
                    className={`cap-drop ${dragOver ? "drag-over" : ""}`}
                    htmlFor="audioFile"
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={onDrop}
                  >
                    <span className="cap-drop-glow" aria-hidden />
                    <span className="cap-drop-icon"><IconUpload size={24} /></span>
                    <span className="cap-drop-title">Drop audio here</span>
                    <span className="cap-drop-sub">or click to browse · MP3, M4A, WAV, and more</span>
                  </label>
                ) : (
                  <div className="cap-file">
                    <span className="cap-file-icon"><IconFileAudio size={24} /></span>
                    <div className="cap-file-body">
                      <span className="cap-file-name" title={selectedFile.name}>{selectedFile.name}</span>
                      <span className="cap-file-meta">
                        {formatBytes(selectedFile.size)} · {formatDuration(fileDuration ?? 0)}
                        {pickedAt ? ` · ${formatDateTime(pickedAt)}` : ""}
                      </span>
                    </div>
                    <button type="button" className="cap-file-change" disabled={busy} onClick={() => fileRef.current?.click()}>
                      Change
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          {showError && (
            <div className="cap-error error-banner error-dismiss">
              <span>{pipeline.errorMessage}</span>
              <button type="button" className="link-btn" onClick={() => pipeline.reset()}>Dismiss</button>
            </div>
          )}

          {!pipeline.busy && (
            <footer className="cap-footer">
              <span className="cap-config-step cap-footer-step">3</span>
              {mode === "record" ? (
                !recorder.isRecording ? (
                  !recorder.recordedBlob ? (
                    <button type="button" className="btn btn-record-cap" disabled={busy} onClick={() => { pipeline.setErrorMessage(""); void recorder.startRecording(); }}>
                      <IconRecord /> Start recording
                    </button>
                  ) : (
                    <div className="cap-footer-row">
                      <button type="button" className="btn btn-ghost" disabled={busy} onClick={recorder.clearRecording}>Discard</button>
                      <button type="button" className="btn btn-primary btn-cap-go" disabled={busy} onClick={() => { const f = recorder.getRecordedFile(); if (f) void processFile(f); }}>
                        Start transcription <IconChevronRight size={16} />
                      </button>
                    </div>
                  )
                ) : (
                  <button type="button" className="btn btn-stop-cap" onClick={recorder.stopRecording}>
                    <IconStop /> Stop recording
                  </button>
                )
              ) : (
                <button type="button" className="btn btn-primary btn-cap-go btn-block" disabled={!readyToProcess || busy} onClick={() => selectedFile && void processFile(selectedFile)}>
                  Start transcription <IconChevronRight size={16} />
                </button>
              )}
            </footer>
          )}
        </div>
      </div>
    </div>
  );
}
