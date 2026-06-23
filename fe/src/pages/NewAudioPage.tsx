import { useEffect, useMemo, useRef, useState } from "react";
import { WaveformBars } from "../components/effects/WaveformBars";
import { IconChevronLeft, IconChevronRight, IconFileAudio, IconRecord, IconStop, IconUpload } from "../components/icons/Icons";
import { LANGUAGES, type SpeakerMode } from "../constants";
import { useCaptureSession } from "../context/CaptureSessionContext";
import { useFeatureAccess } from "../context/FeatureAccessContext";
import { useBreakpoint } from "../hooks/useMediaQuery";
import { formatBytes, formatDuration, getAudioDuration } from "../utils/audio";
import { joinMeetingBot } from "../api/client";

type Props = {
  onBack: () => void;
  onComplete: (jobId: string, meta: { fileName: string; language: string }) => void;
};

const SPEAKER_MODES: { id: SpeakerMode; label: string; hint: string }[] = [
  { id: "auto", label: "Auto", hint: "Best for most meetings" },
  { id: "exact", label: "Exact", hint: "Known speaker count" },
  { id: "range", label: "Range", hint: "Min–max speakers" },
];

export function NewAudioPage({ onBack, onComplete }: Props) {
  const { isMobile: mobile } = useBreakpoint();
  const { googleMeet } = useFeatureAccess();
  const fileRef = useRef<HTMLInputElement>(null);
  const [settingsOpen, setSettingsOpen] = useState(!mobile);
  const [dragOver, setDragOver] = useState(false);
  const [fileDuration, setFileDuration] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState({ language: false, speaker: false });

  const {
    settings,
    updateSettings,
    selectedFile,
    setSelectedFile,
    isRecording,
    recordedBlob,
    elapsedSec,
    durationSec,
    startRecording,
    stopRecording,
    clearRecording,
    getRecordedFile,
    pipeline,
  } = useCaptureSession();

  const {
    mode,
    language,
    speakerMode,
    numSpeakers,
    minSpeakers,
    maxSpeakers,
    captureMode,
    meetUrl,
  } = settings;

  const busy = pipeline.busy || isRecording;

  const modes = useMemo(() => {
    const m: { id: typeof mode; label: string }[] = [
      { id: "upload", label: "Upload" },
      { id: "record", label: "Record" },
    ];
    if (googleMeet.enabled) m.push({ id: "bot", label: "Meet bot" });
    return m;
  }, [googleMeet.enabled, mode]);

  useEffect(() => {
    if (mode === "bot" && !googleMeet.enabled) updateSettings({ mode: "upload" });
  }, [mode, googleMeet.enabled, updateSettings]);

  const params = useMemo(() => {
    if (!language || !speakerMode) return null;
    return {
      language,
      speakerMode,
      ...(speakerMode === "exact" ? { numSpeakers } : {}),
      ...(speakerMode === "range" ? { minSpeakers, maxSpeakers } : {}),
    };
  }, [language, speakerMode, numSpeakers, minSpeakers, maxSpeakers]);

  useEffect(() => {
    if (!selectedFile) {
      setFileDuration(null);
      return;
    }
    void getAudioDuration(selectedFile).then(setFileDuration);
  }, [selectedFile]);

  const validateSettings = () => {
    const errors = { language: !language, speaker: !speakerMode };
    setFieldErrors(errors);
    return !errors.language && !errors.speaker;
  };

  const switchMode = (next: typeof mode) => {
    if (busy) return;
    updateSettings({ mode: next });
    pipeline.reset();
    if (next === "upload") clearRecording();
    else setSelectedFile(null);
  };

  const processFile = async (file: File) => {
    if (!validateSettings() || !params) {
      pipeline.setErrorMessage("Choose language and speaker settings before continuing.");
      return;
    }
    try {
      await pipeline.runUpload(file, params);
    } catch {
      /* completion navigates via CaptureSessionProvider */
    }
  };

  const handleBotJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !googleMeet.enabled) return;
    if (!validateSettings()) {
      pipeline.setErrorMessage("Choose language and speaker settings before continuing.");
      return;
    }
    const trimmed = meetUrl.trim();
    if (!trimmed.includes("meet.google.com/") && !trimmed.includes("zoom.us/j/")) {
      pipeline.setErrorMessage("Enter a valid Google Meet or Zoom link.");
      return;
    }
    try {
      updateSettings({ mode: "bot" });
      pipeline.setBusy(true);
      pipeline.setProgressMessage("Connecting bot to meeting…");
      const data = await joinMeetingBot({ meetUrl: trimmed, ...params! });
      pipeline.reset();
      onComplete(data.jobId, { fileName: "Meeting", language });
    } catch (e) {
      pipeline.setErrorMessage(e instanceof Error ? e.message : "Could not join meeting");
      pipeline.setBusy(false);
    }
  };

  const timerDisplay = isRecording
    ? formatDuration(elapsedSec)
    : recordedBlob
      ? formatDuration(durationSec ?? 0)
      : "0:00";

  const settingsPanel = (
    <div className="cap2-settings">
      <label className={`cap2-field ${fieldErrors.language ? "cap2-field-error" : ""}`}>
        <span>Language <em className="cap2-required">Required</em></span>
        <select
          value={language}
          disabled={busy}
          aria-invalid={fieldErrors.language}
          onChange={(e) => {
            updateSettings({ language: e.target.value });
            if (e.target.value) setFieldErrors((p) => ({ ...p, language: false }));
          }}
        >
          <option value="">Select language…</option>
          {LANGUAGES.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
        </select>
        {fieldErrors.language && <span className="cap2-field-msg">Please select a language.</span>}
      </label>
      {mode === "record" && (
        <label className="cap2-field">
          <span>Audio source</span>
          <select
            value={captureMode}
            disabled={busy}
            onChange={(e) => updateSettings({ captureMode: e.target.value as typeof captureMode })}
          >
            <option value="mic">Microphone</option>
            <option value="system">Tab / system audio</option>
            <option value="both">Mic + system</option>
          </select>
        </label>
      )}
      <div className={`cap2-field ${fieldErrors.speaker ? "cap2-field-error" : ""}`}>
        <span>Speakers <em className="cap2-required">Required</em></span>
        <div className="cap2-speaker-pills" role="group" aria-label="Speaker detection mode">
          {SPEAKER_MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`cap2-pill ${speakerMode === m.id ? "active" : ""}`}
              disabled={busy}
              onClick={() => {
                updateSettings({ speakerMode: m.id });
                setFieldErrors((p) => ({ ...p, speaker: false }));
              }}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="cap2-speaker-disclaimer">
          Auto mode can be less accurate. For best speaker separation, use Exact or Range.
        </p>
        {fieldErrors.speaker && <span className="cap2-field-msg">Please choose a speaker mode.</span>}
      </div>
      {speakerMode === "exact" && (
        <label className="cap2-field">
          <span>Speaker count</span>
          <input
            type="number"
            min={1}
            max={20}
            value={numSpeakers}
            disabled={busy}
            onChange={(e) => updateSettings({ numSpeakers: Number(e.target.value) })}
          />
        </label>
      )}
      {speakerMode === "range" && (
        <div className="cap2-field-row">
          <label className="cap2-field">
            <span>Min</span>
            <input type="number" min={1} max={20} value={minSpeakers} disabled={busy} onChange={(e) => updateSettings({ minSpeakers: Number(e.target.value) })} />
          </label>
          <label className="cap2-field">
            <span>Max</span>
            <input type="number" min={1} max={30} value={maxSpeakers} disabled={busy} onChange={(e) => updateSettings({ maxSpeakers: Number(e.target.value) })} />
          </label>
        </div>
      )}
    </div>
  );

  return (
    <div className="cap-page cap2-page">
      <header className="cap2-header">
        <button type="button" className="cap2-back" onClick={onBack}><IconChevronLeft size={16} /> Back</button>
        <h1>New capture</h1>
      </header>

      {pipeline.busy ? (
        <div className="cap2-processing">
          <div className="loader-ring massive-ring" />
          <h2>{pipeline.status.replace(/_/g, " ")}</h2>
          <p>{pipeline.progressMessage}</p>
          <p className="cap2-processing-hint">You can browse the library — this upload will continue in the background.</p>
        </div>
      ) : (
        <div className="cap2-layout">
          <div className="cap2-segment" role="tablist" aria-label="Capture method">
            {modes.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                aria-selected={mode === m.id}
                className={`cap2-segment-btn ${mode === m.id ? "active" : ""}`}
                onClick={() => switchMode(m.id)}
              >
                {m.label}
              </button>
            ))}
          </div>

          {pipeline.errorMessage && (
            <div className="cap2-error">{pipeline.errorMessage}<button type="button" onClick={() => pipeline.reset()}>Dismiss</button></div>
          )}

          <div className="cap2-body">
            <div className="cap2-main">
              {mode === "upload" && (
                <>
                  <input ref={fileRef} type="file" accept="audio/*,video/*" hidden onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} />
                  {!selectedFile ? (
                    <button
                      type="button"
                      className={`cap2-drop ${dragOver ? "drag" : ""}`}
                      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                      onDragLeave={() => setDragOver(false)}
                      onDrop={(e) => { e.preventDefault(); setDragOver(false); const f = e.dataTransfer.files?.[0]; if (f) setSelectedFile(f); }}
                      onClick={() => fileRef.current?.click()}
                    >
                      <IconUpload size={32} />
                      <strong>Tap to choose a file</strong>
                      <span>MP3 · WAV · WEBM · MP4</span>
                    </button>
                  ) : (
                    <div className="cap2-file">
                      <IconFileAudio size={28} />
                      <div><strong>{selectedFile.name}</strong><span>{formatBytes(selectedFile.size)} · {formatDuration(fileDuration ?? 0)}</span></div>
                      <button type="button" className="cap2-link" onClick={() => fileRef.current?.click()}>Change</button>
                    </div>
                  )}
                  <button type="button" className="cap2-primary" disabled={!selectedFile} onClick={() => selectedFile && void processFile(selectedFile)}>
                    Upload & transcribe
                  </button>
                </>
              )}

              {mode === "record" && (
                <>
                  <div className={`cap2-record-stage ${isRecording ? "live" : ""}`}>
                    {isRecording && <span className="pulse-dot" />}
                    <span className="cap2-timer">{timerDisplay}</span>
                    <WaveformBars active={isRecording} large />
                  </div>
                  {!isRecording ? (
                    !recordedBlob ? (
                      <button
                        type="button"
                        className="cap2-primary record"
                        onClick={() => {
                          if (!validateSettings()) return;
                          void startRecording(captureMode);
                        }}
                      >
                        <IconRecord size={18} /> Start recording
                      </button>
                    ) : (
                      <div className="cap2-record-actions">
                        <button type="button" className="cap2-secondary" onClick={clearRecording}>Discard</button>
                        <button type="button" className="cap2-primary" onClick={() => { const f = getRecordedFile(); if (f) void processFile(f); }}>
                          Transcribe <IconChevronRight size={16} />
                        </button>
                      </div>
                    )
                  ) : (
                    <button type="button" className="cap2-primary stop" onClick={stopRecording}><IconStop size={18} /> Stop</button>
                  )}
                </>
              )}

              {mode === "bot" && googleMeet.enabled && (
                <form className="cap2-meet-form" onSubmit={handleBotJoin}>
                  <label className="cap2-field">
                    <span>Meeting link</span>
                    <input
                      type="url"
                      value={meetUrl}
                      onChange={(e) => updateSettings({ meetUrl: e.target.value })}
                      placeholder="https://meet.google.com/abc-defg-hij"
                      required
                    />
                  </label>
                  <button type="submit" className="cap2-primary" disabled={!meetUrl.trim()}>Invite bot</button>
                </form>
              )}
            </div>

            {mobile ? (
              <details className="cap2-settings-drawer" open={settingsOpen} onToggle={(e) => setSettingsOpen((e.target as HTMLDetailsElement).open)}>
                <summary>Transcription settings</summary>
                {settingsPanel}
              </details>
            ) : (
              <aside className="cap2-aside">{settingsPanel}</aside>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
