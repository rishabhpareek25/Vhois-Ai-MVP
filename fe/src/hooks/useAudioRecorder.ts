import { useCaptureSession } from "../context/CaptureSessionContext";
import type { CaptureMode } from "../context/CaptureSessionContext";

export type { CaptureMode };

export function useAudioRecorder() {
  const session = useCaptureSession();
  return {
    isRecording: session.isRecording,
    recordedBlob: session.recordedBlob,
    elapsedSec: session.elapsedSec,
    durationSec: session.durationSec,
    startRecording: session.startRecording,
    stopRecording: session.stopRecording,
    clearRecording: session.clearRecording,
    getRecordedFile: session.getRecordedFile,
  };
}
