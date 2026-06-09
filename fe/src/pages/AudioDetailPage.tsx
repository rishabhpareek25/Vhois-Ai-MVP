import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  deleteJob,
  getAudioUrl,
  getJobStatus,
  getMom,
  getTranscript,
  updateSpeakers,
} from "../api/client";
import { Toast } from "../components/Toast";
import { Loader } from "../components/Loader";
import { InsightsStudioTab } from "../components/insights/InsightsStudioTab";
import { ExportStudioTab } from "../components/export/ExportStudioTab";
import { normalizeSpeakers } from "../utils/recordingAdapters";
import { RecordingHeader } from "../components/recording/RecordingHeader";
import { RecordingTabs, type TabItem } from "../components/recording/RecordingTabs";
import { TranscriptWorkspace } from "../components/transcript/TranscriptWorkspace";
import { MinutesStudioTab } from "../components/minutes/MinutesStudioTab";
import { useBreakpoint } from "../hooks/useMediaQuery";
import type { JobListItem, MomContent, TranscriptResponse } from "../types";
import type { DetailTabKey } from "../types/recording";
import {
  applySegmentOverrides,
  computeDurationFromSegments,
  normalizeRecording,
  normalizeSegments,
} from "../utils/recordingAdapters";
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
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptResponse | null>(null);
  const [mom, setMom] = useState<MomContent | null>(null);
  const [speakerEdits, setSpeakerEdits] = useState<Record<string, string>>({});
  const [loadingDetail, setLoadingDetail] = useState(true);
  const [audioUrl, setAudioUrl] = useState<string | undefined>();
  const [audioLoading, setAudioLoading] = useState(true);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const showError = useCallback((msg: string) => setToast(msg), []);

  const clearPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const loadTranscript = useCallback(async (id: string) => {
    const data = await getTranscript(id);
    setTranscript(data);
    setSpeakerEdits((prev) => {
      const next = { ...prev };
      for (const [k, v] of Object.entries(data.speakerMap)) if (v) next[k] = v;
      for (const s of extractUniqueSpeakers(data.transcript)) if (!(s in next)) next[s] = data.speakerMap[s] ?? "";
      return next;
    });
  }, []);

  const loadAudioUrl = useCallback(async (id: string) => {
    setAudioLoading(true);
    try {
      const res = await getAudioUrl(id);
      setAudioUrl(res.url);
    } catch {
      setAudioUrl(undefined);
    } finally {
      setAudioLoading(false);
    }
  }, []);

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
      setStatus(res.status);
      setProgressMessage(res.progressMessage ?? "");
      if (res.status === "TRANSCRIPT_READY" || res.status === "MOM_READY") {
        clearPoll();
        await loadTranscript(jobId);
        void loadAudioUrl(jobId);
        if (res.status === "MOM_READY") await loadMom(jobId);
      } else if (res.status === "FAILED") {
        clearPoll();
        if (res.errorMessage) showError(res.errorMessage);
      }
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e));
      clearPoll();
    }
  }, [jobId, clearPoll, loadTranscript, loadMom, loadAudioUrl, showError]);

  useEffect(() => {
    clearPoll();
    setTranscript(null);
    setMom(null);
    setAudioUrl(undefined);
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
    () => (transcript?.transcript ? extractUniqueSpeakers(transcript.transcript) : Object.keys(speakerEdits)),
    [transcript, speakerEdits]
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

  const saveSpeakers = async () => {
    setBusy(true);
    try {
      const cleaned: Record<string, string> = {};
      for (const [k, v] of Object.entries(speakerEdits)) if (v.trim()) cleaned[k] = v.trim();
      await updateSpeakers(jobId, cleaned);
      await loadTranscript(jobId);
      if (mom) await loadMom(jobId);
    } catch (e) {
      showError(e instanceof Error ? e.message : String(e));
      throw e;
    } finally {
      setBusy(false);
    }
  };

  const handleSpeakerNameChange = useCallback((speakerId: string, name: string) => {
    setSpeakerEdits((prev) => ({ ...prev, [speakerId]: name }));
  }, []);

  const handleResetSpeakerName = useCallback(
    (speakerId: string) => {
      setSpeakerEdits((prev) => ({ ...prev, [speakerId]: transcript?.speakerMap[speakerId] ?? "" }));
    },
    [transcript?.speakerMap]
  );

  useEffect(() => {
    if ((tab !== "insights" && tab !== "raw") || mom || !hasTranscript) return;
    void loadMom(jobId);
  }, [tab, mom, hasTranscript, jobId, loadMom]);

  return (
    <div className="rec-page">
      {toast && <Toast message={toast} onDismiss={() => setToast("")} />}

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
            loading={loadingDetail && !hasTranscript}
            isProcessing={isProcessing}
            audioLoading={audioLoading && !audioUrl}
            speakersSaving={busy}
            onSpeakerNameChange={handleSpeakerNameChange}
            onResetSpeakerName={handleResetSpeakerName}
            onSaveSpeakerNames={saveSpeakers}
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
          />
        )}

        {tab === "speakers" && (
          <div className="rec-tab-content speakers-v2">
            <div className="speakers-v2-head">
              <div>
                <h2 className="speakers-v2-title">Who spoke?</h2>
                <p className="hint">Names sync across transcript, minutes & insights.</p>
              </div>
              <button type="button" className="btn btn-sm" disabled={busy || !speakerIds.length} onClick={() => void saveSpeakers()}>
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
            />
          ))}

        {tab === "raw" && (
          <ExportStudioTab
            jobId={jobId}
            recording={recording}
            transcript={transcript}
            segments={segmentsWithNames}
            speakers={normalizeSpeakers(segmentsWithNames, speakerEdits)}
            mom={mom}
            onError={showError}
            onSuccess={(msg) => setToast(msg)}
          />
        )}
      </div>
    </div>
  );
}
