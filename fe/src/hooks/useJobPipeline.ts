import { useCaptureSession } from "../context/CaptureSessionContext";

export function useJobPipeline() {
  const session = useCaptureSession();
  const p = session.pipeline;
  return {
    busy: p.busy,
    setBusy: p.setBusy,
    jobId: null as string | null,
    setJobId: () => {},
    status: p.status,
    setStatus: () => {},
    progressMessage: p.progressMessage,
    setProgressMessage: p.setProgressMessage,
    errorMessage: p.errorMessage,
    setErrorMessage: p.setErrorMessage,
    pollRef: { current: null },
    clearPoll: () => {},
    reset: p.reset,
    runUpload: p.runUpload,
  };
}
