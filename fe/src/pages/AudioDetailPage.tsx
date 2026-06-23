import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  deleteJob,
  fetchAudioBlob,
  getJobStatus,
  getMom,
  getTranscript,
  startJob,
  translateTranscript,
  updateTranscript,
} from "../api/client";
import { ToastHost } from "../components/ToastHost";
import { useToast } from "../hooks/useToast";
import { Loader } from "../components/Loader";
import { InsightsStudioTab } from "../components/insights/InsightsStudioTab";
import { ExportStudioTab } from "../components/export/ExportStudioTab";
import { normalizeSpeakers, collectSpeakerRoster, nextSpeakerId } from "../utils/recordingAdapters";
import { RecordingHeader } from "../components/recording/RecordingHeader";
import { RecordingTabs, type TabItem } from "../components/recording/RecordingTabs";
import { TranscriptWorkspace } from "../components/transcript/TranscriptWorkspace";
import { MinutesStudioTab } from "../components/minutes/MinutesStudioTab";
import { useBreakpoint } from "../hooks/useMediaQuery";
import { useSessionCritical } from "../hooks/useSessionCritical";
import type { JobListItem, MomContent, TranscriptResponse } from "../types";
import type { DetailTabKey } from "../types/recording";
import {
  applySegmentOverrides,
  computeDurationFromSegments,
  normalizeRecording,
  normalizeSegments,
  segmentsToApi,
} from "../utils/recordingAdapters";
import type { TranscriptSegment } from "../types/recording";
import {
  TERMINAL_STATUSES,
  extractUniqueSpeakers,
  speakerClass,
} from "../utils/helpers";

const RECORDING_TABS: TabItem[] = [
  { key: "transcript", label: "Transcript" },
  { key: "mom", label: "Minutes" },
  { key: "speakers", label: "Speakers" },
  { key: "insights", label: "Insights" },
  { key: "raw", label: "Export" },
];

const POLL_MS = 5000;

type Props = { job: JobListItem; onBack: () => void; onDeleted: () => void };

export function AudioDetailPage({ job, onBack, onDeleted }: Props) {
  const { isMobile } = useBreakpoint();
  const jobId = job.jobId;
  const [tab, setTab] = useState<DetailTabKey>("transcript");
  const [status, setStatus] = useState(job.status);
  const [progressMessage, setProgressMessage] = useState("");
  const { toasts, dismiss, success: showSuccess, error: showError } = useToast();
  const [busy, setBusy] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const processingRef = useRef(false);
  const [transcript, setTranscript] = useState<TranscriptResponse | null>(null);
  const [mom, setMom] = useState<MomContent | null>(null);
  const [speakerEdits, setSpeakerEdits] = useState<Record<string, string>>({});
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [audioUrl, setAudioUrl] = useState<string | undefined>();
  const [audioLoading, setAudioLoading] = useState(true);
  const [transcriptVersion, setTranscriptVersion] = useState(0);
  const [translating, setTranslating] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useSessionCritical(busy || translating);

  const clearPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const loadTranscript = useCallback(async (id: string) => {
    const data = await getTranscript(id);
    setTranscript(data);
    setSpeakerEdits(() => {
      const next: Record<string, string> = { ...data.speakerMap };
      for (const s of extractUniqueSpeakers(data.transcript)) {
        if (!(s in next)) next[s] = "";
      }
      return next;
    });
    setTranscriptVersion((v) => v + 1);
  }, []);

  const audioObjectUrlRef = useRef<string | undefined>(undefined);
  const audioLoadGenRef = useRef(0);

  const loadAudioUrl = useCallback(async (id: string) => {
    const gen = ++audioLoadGenRef.current;
    setAudioLoading(true);
    try {
      const blob = await fetchAudioBlob(id);
      if (gen !== audioLoadGenRef.current) return;
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }
      const url = URL.createObjectURL(blob);
      audioObjectUrlRef.current = url;
      setAudioUrl(url);
    } catch {
      if (gen !== audioLoadGenRef.current) return;
      setAudioUrl(undefined);
    } finally {
      if (gen === audioLoadGenRef.current) {
        setAudioLoading(false);
      }
    }
  }, []);

  useEffect(
    () => () => {
      if (audioObjectUrlRef.current) {
        URL.revokeObjectURL(audioObjectUrlRef.current);
      }
    },
    []
  );

  const loadMom = useCallback(async (id: string) => {
    try {
      setMom((await getMom(id)).mom);
    } catch {
      setMom(null);
    }
  }, []);

  const pollStatus = useCallback(async () => {
    try {
      const res = await getJobStatus(jobId);
      const wasProcessing = processingRef.current;
      setStatus(res.status);
      setProgressMessage(res.progressMessage ?? "");
      if (res.status === "TRANSCRIPT_READY" || res.status === "MOM_READY") {
        clearPoll();
        processingRef.current = false;
        await loadTranscript(jobId);
        void loadAudioUrl(jobId);
        if (res.status === "MOM_READY") await loadMom(jobId);
        if (wasProcessing) {
          const name = job.fileName || "capture";
          showSuccess(`Transcript ready — ${name}`);
        }
      } else if (res.status === "FAILED") {
        clearPoll();
        processingRef.current = false;
        showError(res.errorMessage || `Transcription failed — ${job.fileName || "capture"}`);
      } else if (
        res.status.includes("PROCESSING") ||
        res.status === "UPLOADING" ||
        res.status === "STARTING"
      ) {
        processingRef.current = true;
      }
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e));
      clearPoll();
    }
  }, [jobId, job.fileName, clearPoll, loadTranscript, loadMom, loadAudioUrl, showError, showSuccess]);

  useEffect(() => {
    clearPoll();
    audioLoadGenRef.current += 1;
    setTranscript(null);
    setMom(null);
    setAudioUrl(undefined);
    setAudioLoading(true);
    setLoadingDetail(true);
    void (async () => {
      try {
        const res = await getJobStatus(jobId);
        setStatus(res.status);
        setProgressMessage(res.progressMessage ?? "");
        if (res.status === "TRANSCRIPT_READY" || res.status === "MOM_READY") {
          await loadTranscript(jobId);
          void loadAudioUrl(jobId);
          if (res.status === "MOM_READY") await loadMom(jobId);
        } else if (!TERMINAL_STATUSES.has(res.status)) {
          processingRef.current =
            res.status.includes("PROCESSING") || res.status === "UPLOADING" || res.status === "STARTING";
          void pollStatus();
          pollRef.current = setInterval(() => void pollStatus(), POLL_MS);
        }
      } catch (e) {
        showError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoadingDetail(false);
      }
    })();
    return clearPoll;
  }, [jobId, clearPoll, loadTranscript, loadMom, loadAudioUrl, pollStatus, showError]);

  const rawSegments = useMemo(() => normalizeSegments(transcript), [transcript]);
  const segmentsWithNames = useMemo(
    () => applySegmentOverrides(rawSegments, {}, speakerEdits),
    [rawSegments, speakerEdits]
  );
  const duration = useMemo(
    () => computeDurationFromSegments(segmentsWithNames),
    [segmentsWithNames]
  );
  const recording = useMemo(
    () => normalizeRecording({ ...job, status }, audioUrl, duration),
    [job, status, audioUrl, duration]
  );

  const speakerIds = useMemo(
    () => collectSpeakerRoster(rawSegments, speakerEdits),
    [rawSegments, speakerEdits]
  );

  const speakerStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const s of transcript?.transcript ?? []) counts[s.speaker] = (counts[s.speaker] ?? 0) + 1;
    return counts;
  }, [transcript]);

  const hasTranscript = (transcript?.transcript?.length ?? 0) > 0;
  const isProcessing = status.includes("PROCESSING") || status === "UPLOADING" || status === "STARTING";
  const awaitingTranscript =
    !hasTranscript &&
    status !== "FAILED" &&
    (loadingDetail || isProcessing || status === "TRANSCRIPT_READY" || status === "MOM_READY");
  const handleDelete = async () => {
    if (!window.confirm(`Delete "${job.fileName || "this audio"}"?`)) return;
    setBusy(true);
    try {
      await deleteJob(jobId);
      onDeleted();
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleRetry = async () => {
    setRetrying(true);
    try {
      await startJob(jobId);
      setStatus("PROCESSING_TRANSCRIPTION");
      setProgressMessage("Transcription job restarted.");
      processingRef.current = true;
      void pollStatus();
      pollRef.current = setInterval(() => void pollStatus(), POLL_MS);
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e));
    } finally {
      setRetrying(false);
    }
  };

  const saveTranscript = useCallback(
    async (segments: TranscriptSegment[], speakerMap: Record<string, string>) => {
      setBusy(true);
      try {
        const roster = collectSpeakerRoster(segments, speakerMap);
        const cleaned: Record<string, string> = {};
        for (const id of roster) cleaned[id] = (speakerMap[id] ?? "").trim();
        await updateTranscript(jobId, {
          speakerMap: cleaned,
          segments: segmentsToApi(segments),
        });
        try {
          await loadTranscript(jobId);
        } catch {
          showSuccess("Transcript saved — refresh if segments look stale");
          return;
        }
        if (mom) void loadMom(jobId);
        showSuccess("Transcript saved");
      } catch (e) {
        showError(e instanceof Error ? e.message : String(e));
        throw e;
      } finally {
        setBusy(false);
      }
    },
    [jobId, loadTranscript, loadMom, mom, showError, showSuccess]
  );

  const handleSpeakerNameChange = useCallback((speakerId: string, name: string) => {
    setSpeakerEdits((prev) => ({ ...prev, [speakerId]: name }));
  }, []);

  const handleResetSpeakerName = useCallback(
    (speakerId: string) => {
      setSpeakerEdits((prev) => ({ ...prev, [speakerId]: transcript?.speakerMap[speakerId] ?? "" }));
    },
    [transcript?.speakerMap]
  );

  const handleAddSpeaker = useCallback(() => {
    setSpeakerEdits((prev) => {
      const roster = collectSpeakerRoster(rawSegments, prev);
      const id = nextSpeakerId(roster);
      return { ...prev, [id]: "" };
    });
  }, [rawSegments]);

  const handleDeleteSpeaker = useCallback((speakerId: string) => {
    setSpeakerEdits((prev) => {
      const { [speakerId]: _, ...rest } = prev;
      return rest;
    });
  }, []);

  const handleTranslateTranscript = useCallback(async () => {
    if (translating || !hasTranscript) return;
    setTranslating(true);
    try {
      const data = await translateTranscript(jobId);
      setTranscript(data);
      setSpeakerEdits(() => {
        const next: Record<string, string> = { ...data.speakerMap };
        for (const s of extractUniqueSpeakers(data.transcript)) {
          if (!(s in next)) next[s] = "";
        }
        return next;
      });
      setTranscriptVersion((v) => v + 1);
      showSuccess("Transcript translated to English");
    } catch (e) {
      showError(e instanceof Error ? e.message : "Translation failed");
    } finally {
      setTranslating(false);
    }
  }, [translating, hasTranscript, jobId, showSuccess, showError]);

  useEffect(() => {
    if ((tab !== "insights" && tab !== "raw") || mom || !hasTranscript) return;
    void loadMom(jobId);
  }, [tab, mom, hasTranscript, jobId, loadMom]);

  return (
    <div className="rec-page">
      <ToastHost toasts={toasts} onDismiss={dismiss} />

      <div className="rec-page-sticky">
        <RecordingHeader
          title={job.fileName || "Untitled capture"}
          language={job.language}
          status={status}
          duration={duration}
          speakerCount={speakerIds.length}
          segmentCount={rawSegments.length}
          progressMessage={progressMessage}
          isMobile={isMobile}
          onBack={onBack}
          onDelete={() => void handleDelete()}
          onExport={() => setTab("raw")}
          onRetry={status === "FAILED" ? () => void handleRetry() : undefined}
          retrying={retrying}
        />
        <RecordingTabs activeTab={tab} onTabChange={setTab} tabs={RECORDING_TABS} />
        {isProcessing && (
          <div className="progress-bar-wrap rec-progress">
            <div className="progress-bar-fill" />
          </div>
        )}
      </div>

      <div className="rec-page-body">
        {tab === "transcript" && (
          <TranscriptWorkspace
            recording={recording}
            rawSegments={rawSegments}
            speakerMap={speakerEdits}
            originalSpeakerMap={transcript?.speakerMap ?? {}}
            resetKey={transcriptVersion}
            loading={loadingDetail && !hasTranscript}
            isProcessing={isProcessing}
            audioLoading={audioLoading && !audioUrl}
            saving={busy}
            translating={translating}
            onTranslate={() => void handleTranslateTranscript()}
            onSpeakerNameChange={handleSpeakerNameChange}
            onResetSpeakerName={handleResetSpeakerName}
            onAddSpeaker={handleAddSpeaker}
            onDeleteSpeaker={handleDeleteSpeaker}
            onSaveTranscript={saveTranscript}
          />
        )}

        {tab === "mom" && (
          <MinutesStudioTab
            jobId={jobId}
            fileName={job.fileName}
            transcript={transcript}
            existingMom={mom}
            hasTranscript={hasTranscript}
            awaitingTranscript={awaitingTranscript}
            onMomUpdated={(updated) => {
              setMom(updated);
              setStatus("MOM_READY");
            }}
            onError={showError}
            onSuccess={showSuccess}
          />
        )}

        {tab === "speakers" && (
          <div className="rec-tab-content speakers-v2">
            <div className="speakers-v2-head">
              <div>
                <h2 className="speakers-v2-title">Who spoke?</h2>
                <p className="hint">Names sync across transcript, minutes & insights.</p>
              </div>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={busy || !speakerIds.length}
                onClick={() => void saveTranscript(segmentsWithNames, speakerEdits)}
              >
                {busy ? "Saving…" : "Save all"}
              </button>
            </div>
            {speakerIds.length === 0 ? (
              <p className="table-empty">Speakers appear after transcription.</p>
            ) : (
              <div className="speaker-roster">
                {speakerIds.map((id, idx) => {
                  const auto = transcript?.speakerMap[id] && !speakerEdits[id];
                  const name = speakerEdits[id] ?? "";
                  const initial = (name || id).replace(/SPEAKER_/i, "S").charAt(0).toUpperCase();
                  return (
                    <div key={id} className={`speaker-roster-card ${speakerClass(id)}`}>
                      <div className="speaker-avatar">{initial}</div>
                      <div className="speaker-roster-body">
                        <div className="speaker-roster-meta">
                          <span className="speaker-roster-num">Voice {idx + 1}</span>
                          {auto && <span className="speaker-auto-badge">AI detected</span>}
                          <span className="speaker-seg-count">{speakerStats[id] ?? 0} segments</span>
                        </div>
                        <input
                          className="speaker-name-input"
                          value={name}
                          onChange={(e) => setSpeakerEdits((p) => ({ ...p, [id]: e.target.value }))}
                          placeholder="Enter name…"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {tab === "insights" &&
          (loadingDetail && !hasTranscript ? (
            <div className="rec-tab-content">
              <Loader label="Loading…" />
            </div>
          ) : (
            <InsightsStudioTab
              jobId={jobId}
              fileName={job.fileName || "recording"}
              transcript={transcript}
              mom={mom}
              hasTranscript={hasTranscript}
              onMomUpdated={(updated) => {
                setMom(updated);
                setStatus("MOM_READY");
              }}
              onError={showError}
              onSuccess={showSuccess}
            />
          ))}

        {tab === "raw" && (
          <ExportStudioTab
            jobId={jobId}
            recording={recording}
            transcript={transcript}
            segments={segmentsWithNames}
            speakers={normalizeSpeakers(segmentsWithNames, speakerEdits, speakerIds)}
            mom={mom}
            onError={showError}
            onSuccess={showSuccess}
          />
        )}
      </div>
    </div>
  );
}
