import { useCallback, useEffect, useRef, useState } from "react";

export function useAudioRecorder() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [durationSec, setDurationSec] = useState<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const startRecording = useCallback(async () => {
    setRecordedBlob(null);
    setDurationSec(null);
    setElapsedSec(0);
    chunksRef.current = [];
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    streamRef.current = stream;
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
      stream.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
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
  }, []);

  const stopRecording = useCallback(() => {
    const recorder = mediaRecorderRef.current;
    if (recorder && recorder.state !== "inactive") recorder.stop();
    setIsRecording(false);
  }, []);

  const clearRecording = useCallback(() => {
    clearTimer();
    setRecordedBlob(null);
    setElapsedSec(0);
    setDurationSec(null);
  }, []);

  useEffect(() => () => clearTimer(), []);

  const getRecordedFile = useCallback((): File | null => {
    if (!recordedBlob) return null;
    const ext = recordedBlob.type.includes("webm") ? "webm" : "m4a";
    return new File([recordedBlob], `recorded-meeting-${Date.now()}.${ext}`, { type: recordedBlob.type });
  }, [recordedBlob]);

  return {
    isRecording,
    recordedBlob,
    elapsedSec,
    durationSec,
    startRecording,
    stopRecording,
    clearRecording,
    getRecordedFile,
  };
}
