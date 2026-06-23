import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  createUploadUrl,
  startJob,
  uploadFileToS3,
  type UploadUrlParams,
} from "../api/client";
import type { SpeakerMode } from "../constants";
import type { AppView } from "../constants";

export type CaptureMode = "mic" | "system" | "both";
export type CapturePageMode = "upload" | "record" | "bot";

export type CaptureSettings = {
  mode: CapturePageMode;
  language: string;
  speakerMode: SpeakerMode | "";
  numSpeakers: number;
  minSpeakers: number;
  maxSpeakers: number;
  captureMode: CaptureMode;
  meetUrl: string;
};

const SYS_AUDIO = {
  echoCancellation: false,
  noiseSuppression: false,
  autoGainControl: false,
};

function stopStreams(streams: MediaStream[]) {
  streams.forEach((s) => s.getTracks().forEach((t) => t.stop()));
}

async function acquireCaptureStream(mode: CaptureMode): Promise<{ stream: MediaStream; cleanup: () => void }> {
  if (mode === "mic") {
    const mic = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    return { stream: mic, cleanup: () => stopStreams([mic]) };
  }

  if (mode === "system") {
    const sys = await navigator.mediaDevices.getDisplayMedia({ audio: SYS_AUDIO, video: true });
    if (sys.getAudioTracks().length === 0) {
      stopStreams([sys]);
      throw new Error("No system audio found. Enable “Share tab audio” in the browser prompt.");
    }
    sys.getVideoTracks().forEach((t) => t.stop());
    return { stream: new MediaStream(sys.getAudioTracks()), cleanup: () => stopStreams([sys]) };
  }

  const mic = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
  const sys = await navigator.mediaDevices.getDisplayMedia({ audio: SYS_AUDIO, video: true });
  if (sys.getAudioTracks().length === 0) {
    stopStreams([mic, sys]);
    throw new Error("No system audio found. Enable “Share tab audio” in the browser prompt.");
  }
  sys.getVideoTracks().forEach((t) => t.stop());

  const ctx = new AudioContext();
  const dest = ctx.createMediaStreamDestination();
  if (mic.getAudioTracks().length) ctx.createMediaStreamSource(mic).connect(dest);
  if (sys.getAudioTracks().length) ctx.createMediaStreamSource(sys).connect(dest);

  return {
    stream: dest.stream,
    cleanup: () => {
      void ctx.close();
      stopStreams([mic, sys]);
    },
  };
}

export type CaptureActivity =
  | { kind: "idle" }
  | { kind: "recording"; elapsedSec: number }
  | { kind: "recorded"; durationSec: number }
  | { kind: "upload"; status: string; message: string }
  | { kind: "bot"; message: string };

type CompleteMeta = { fileName: string; language: string };

type CaptureSessionContextValue = {
  settings: CaptureSettings;
  updateSettings: (patch: Partial<CaptureSettings>) => void;
  selectedFile: File | null;
  setSelectedFile: (file: File | null) => void;
  isRecording: boolean;
  recordedBlob: Blob | null;
  elapsedSec: number;
  durationSec: number | null;
  startRecording: (mode?: CaptureMode) => Promise<void>;
  stopRecording: () => void;
  clearRecording: () => void;
  getRecordedFile: () => File | null;
  pipeline: {
    busy: boolean;
    status: string;
    progressMessage: string;
    errorMessage: string;
    setBusy: (v: boolean) => void;
    setProgressMessage: (v: string) => void;
    setErrorMessage: (v: string) => void;
    reset: () => void;
    runUpload: (file: File, params: Omit<UploadUrlParams, "fileName" | "contentType">) => Promise<string>;
  };
  activity: CaptureActivity;
  cancelActiveWork: () => void;
  registerNavigate: (fn: (view: AppView) => void) => void;
  goToCapture: () => void;
};

const defaultSettings: CaptureSettings = {
  mode: "upload",
  language: "",
  speakerMode: "",
  numSpeakers: 2,
  minSpeakers: 2,
  maxSpeakers: 8,
  captureMode: "both",
  meetUrl: "",
};

const CaptureSessionContext = createContext<CaptureSessionContextValue | null>(null);

export function CaptureSessionProvider({
  children,
  onUploadComplete,
}: {
  children: ReactNode;
  onUploadComplete?: (jobId: string, meta: CompleteMeta) => void;
}) {
  const [settings, setSettings] = useState<CaptureSettings>(defaultSettings);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [durationSec, setDurationSec] = useState<number | null>(null);

  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [progressMessage, setProgressMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const cleanupRef = useRef<(() => void) | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const navigateRef = useRef<((view: AppView) => void) | null>(null);
  const uploadAbortRef = useRef<AbortController | null>(null);

  const updateSettings = useCallback((patch: Partial<CaptureSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const registerNavigate = useCallback((fn: (view: AppView) => void) => {
    navigateRef.current = fn;
  }, []);

  const goToCapture = useCallback(() => {
    navigateRef.current?.("new-audio");
  }, []);

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const releaseStream = useCallback(() => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  }, []);

  const startRecording = useCallback(async (mode: CaptureMode = "mic") => {
    setRecordedBlob(null);
    setDurationSec(null);
    setElapsedSec(0);
    chunksRef.current = [];
    releaseStream();

    const { stream, cleanup } = await acquireCaptureStream(mode);
    cleanupRef.current = cleanup;

    const mimeType = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
    const recorder = new MediaRecorder(stream, { mimeType });
    mediaRecorderRef.current = recorder;
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      clearTimer();
      const blob = new Blob(chunksRef.current, { type: mimeType });
      setRecordedBlob(blob);
      if (startedAtRef.current) {
        setDurationSec(Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)));
      }
      releaseStream();
      startedAtRef.current = null;
    };
    recorder.start();
    startedAtRef.current = Date.now();
    timerRef.current = setInterval(() => {
      if (startedAtRef.current) {
        setElapsedSec(Math.floor((Date.now() - startedAtRef.current) / 1000));
      }
    }, 500);
    setIsRecording(true);
  }, [releaseStream]);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    setIsRecording(false);
  }, []);

  const clearRecording = useCallback(() => {
    clearTimer();
    releaseStream();
    setRecordedBlob(null);
    setElapsedSec(0);
    setDurationSec(null);
    setIsRecording(false);
  }, [releaseStream]);

  const getRecordedFile = useCallback((): File | null => {
    if (!recordedBlob) return null;
    const ext = recordedBlob.type.includes("webm") ? "webm" : "m4a";
    return new File([recordedBlob], `recorded-meeting-${Date.now()}.${ext}`, { type: recordedBlob.type });
  }, [recordedBlob]);

  const resetPipeline = useCallback(() => {
    uploadAbortRef.current?.abort();
    uploadAbortRef.current = null;
    setStatus("");
    setProgressMessage("");
    setErrorMessage("");
    setBusy(false);
  }, []);

  const runUpload = useCallback(
    async (file: File, params: Omit<UploadUrlParams, "fileName" | "contentType">) => {
      setBusy(true);
      setErrorMessage("");
      const abort = new AbortController();
      uploadAbortRef.current = abort;
      try {
        const meta = await createUploadUrl({
          ...params,
          fileName: file.name,
          contentType: file.type || "application/octet-stream",
        });
        if (abort.signal.aborted) throw new Error("Upload cancelled");
        setStatus("UPLOADING");
        setProgressMessage("Transmitting audio to secure vault…");
        await uploadFileToS3(meta.uploadUrl, file, abort.signal);
        if (abort.signal.aborted) throw new Error("Upload cancelled");
        setStatus("STARTING");
        setProgressMessage("Waking transcription engine…");
        await startJob(meta.jobId);
        if (abort.signal.aborted) throw new Error("Upload cancelled");
        setStatus("PROCESSING_TRANSCRIPTION");
        setProgressMessage("Diarizing voices · decoding speech · mapping speakers");
        onUploadComplete?.(meta.jobId, { fileName: file.name, language: params.language });
        resetPipeline();
        return meta.jobId;
      } catch (e) {
        if (abort.signal.aborted || (e instanceof Error && e.message === "Upload cancelled")) {
          setErrorMessage("Upload cancelled");
        } else {
          setErrorMessage(e instanceof Error ? e.message : String(e));
        }
        setBusy(false);
        throw e;
      }
    },
    [onUploadComplete, resetPipeline]
  );

  const cancelActiveWork = useCallback(() => {
    if (isRecording) {
      stopRecording();
      return;
    }
    if (recordedBlob) {
      clearRecording();
      return;
    }
    if (busy) {
      resetPipeline();
    }
  }, [isRecording, recordedBlob, busy, stopRecording, clearRecording, resetPipeline]);

  const activity: CaptureActivity = useMemo(() => {
    if (isRecording) return { kind: "recording", elapsedSec };
    if (recordedBlob && !busy) return { kind: "recorded", durationSec: durationSec ?? elapsedSec };
    if (busy && settings.mode === "bot") return { kind: "bot", message: progressMessage || "Connecting bot…" };
    if (busy) return { kind: "upload", status, message: progressMessage || "Processing…" };
    return { kind: "idle" };
  }, [
    isRecording,
    elapsedSec,
    recordedBlob,
    busy,
    durationSec,
    settings.mode,
    progressMessage,
    status,
  ]);

  const pipeline = useMemo(
    () => ({
      busy,
      status,
      progressMessage,
      errorMessage,
      setBusy,
      setProgressMessage,
      setErrorMessage,
      reset: resetPipeline,
      runUpload,
    }),
    [busy, status, progressMessage, errorMessage, resetPipeline, runUpload]
  );

  const value: CaptureSessionContextValue = useMemo(
    () => ({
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
      activity,
      cancelActiveWork,
      registerNavigate,
      goToCapture,
    }),
    [
      settings,
      updateSettings,
      selectedFile,
      isRecording,
      recordedBlob,
      elapsedSec,
      durationSec,
      startRecording,
      stopRecording,
      clearRecording,
      getRecordedFile,
      pipeline,
      activity,
      cancelActiveWork,
      registerNavigate,
      goToCapture,
    ]
  );

  return <CaptureSessionContext.Provider value={value}>{children}</CaptureSessionContext.Provider>;
}

export function useCaptureSession() {
  const ctx = useContext(CaptureSessionContext);
  if (!ctx) throw new Error("useCaptureSession must be used within CaptureSessionProvider");
  return ctx;
}

export function useCaptureSessionOptional() {
  return useContext(CaptureSessionContext);
}
