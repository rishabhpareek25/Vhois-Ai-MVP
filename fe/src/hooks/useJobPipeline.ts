import { useCallback, useRef, useState } from "react";
import {
  createUploadUrl,
  startJob,
  uploadFileToS3,
  type UploadUrlParams,
} from "../api/client";

export function useJobPipeline() {
  const [busy, setBusy] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState("");
  const [progressMessage, setProgressMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    clearPoll();
    setJobId(null);
    setStatus("");
    setProgressMessage("");
    setErrorMessage("");
    setBusy(false);
  }, [clearPoll]);

  const runUpload = useCallback(
    async (file: File, params: Omit<UploadUrlParams, "fileName" | "contentType">) => {
      setBusy(true);
      setErrorMessage("");
      setJobId(null);
      try {
        const meta = await createUploadUrl({
          ...params,
          fileName: file.name,
          contentType: file.type || "application/octet-stream",
        });
        setJobId(meta.jobId);
        setStatus("UPLOADING");
        setProgressMessage("Transmitting audio to secure vault…");
        await uploadFileToS3(meta.uploadUrl, file);
        setStatus("STARTING");
        setProgressMessage("Waking transcription engine…");
        await startJob(meta.jobId);
        setStatus("PROCESSING_TRANSCRIPTION");
        setProgressMessage("Diarizing voices · decoding speech · mapping speakers");
        return meta.jobId;
      } catch (e) {
        setErrorMessage(e instanceof Error ? e.message : String(e));
        setBusy(false);
        throw e;
      }
    },
    []
  );

  return {
    busy,
    setBusy,
    jobId,
    setJobId,
    status,
    setStatus,
    progressMessage,
    setProgressMessage,
    errorMessage,
    setErrorMessage,
    pollRef,
    clearPoll,
    reset,
    runUpload,
  };
}
