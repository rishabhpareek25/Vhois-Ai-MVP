import { useCallback, useEffect, useRef, useState } from "react";
import type { TranscriptSegment } from "../types/recording";

type Options = {
  audioUrl?: string;
  segments: TranscriptSegment[];
  onTimeUpdate?: (time: number) => void;
};

export function useAudioController({ audioUrl, segments, onTimeUpdate }: Options) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const segmentEndRef = useRef<number | null>(null);
  const lastTickRef = useRef(0);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [activeSegmentId, setActiveSegmentId] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const el = new Audio();
    el.preload = "metadata";
    audioRef.current = el;

    const onLoaded = () => {
      setDuration(Number.isFinite(el.duration) ? el.duration : 0);
      setReady(true);
      setError(null);
    };
    const onErr = () => {
      setError("Audio unavailable");
      setReady(false);
    };
    const onEnded = () => {
      setIsPlaying(false);
      segmentEndRef.current = null;
    };

    el.addEventListener("loadedmetadata", onLoaded);
    el.addEventListener("error", onErr);
    el.addEventListener("ended", onEnded);

    return () => {
      el.pause();
      el.removeEventListener("loadedmetadata", onLoaded);
      el.removeEventListener("error", onErr);
      el.removeEventListener("ended", onEnded);
      audioRef.current = null;
    };
  }, []);

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audioUrl) {
      setReady(false);
      return;
    }
    setReady(false);
    setError(null);
    el.src = audioUrl;
    el.load();
  }, [audioUrl]);

  const tick = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    const t = el.currentTime;
    setCurrentTime(t);
    onTimeUpdate?.(t);

    const segEnd = segmentEndRef.current;
    if (segEnd != null && t >= segEnd - 0.05) {
      el.pause();
      setIsPlaying(false);
      segmentEndRef.current = null;
    }

    const active = segments.find((s) => t >= s.start && t < s.end);
    setActiveSegmentId(active?.id ?? null);
  }, [segments, onTimeUpdate]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onTime = () => {
      const now = performance.now();
      if (now - lastTickRef.current < 80) return;
      lastTickRef.current = now;
      tick();
    };

    el.addEventListener("timeupdate", onTime);
    return () => el.removeEventListener("timeupdate", onTime);
  }, [tick]);

  const play = useCallback(async () => {
    const el = audioRef.current;
    if (!el) return;
    segmentEndRef.current = null;
    try {
      await el.play();
      setIsPlaying(true);
    } catch {
      setError("Playback blocked");
    }
  }, []);

  const pause = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    el.pause();
    setIsPlaying(false);
    segmentEndRef.current = null;
  }, []);

  const toggle = useCallback(() => {
    if (isPlaying) pause();
    else void play();
  }, [isPlaying, play, pause]);

  const seek = useCallback(
    (time: number) => {
      const el = audioRef.current;
      if (!el) return;
      const max = Number.isFinite(el.duration) ? el.duration : duration;
      const t = Math.max(0, Math.min(time, max || time));
      el.currentTime = t;
      setCurrentTime(t);
      tick();
    },
    [duration, tick]
  );

  const playSegment = useCallback(
    async (segmentId: string) => {
      const seg = segments.find((s) => s.id === segmentId);
      const el = audioRef.current;
      if (!seg || !el) return;
      segmentEndRef.current = seg.end;
      el.currentTime = seg.start;
      setCurrentTime(seg.start);
      setActiveSegmentId(segmentId);
      try {
        await el.play();
        setIsPlaying(true);
      } catch {
        setError("Playback blocked");
      }
    },
    [segments]
  );

  const playRange = useCallback(async (start: number, end: number) => {
    const el = audioRef.current;
    if (!el) return;
    segmentEndRef.current = end;
    el.currentTime = start;
    setCurrentTime(start);
    setActiveSegmentId(null);
    try {
      await el.play();
      setIsPlaying(true);
    } catch {
      setError("Playback blocked");
    }
  }, []);

  return {
    audioRef,
    isPlaying,
    currentTime,
    duration: duration || segments.reduce((m, s) => Math.max(m, s.end), 0),
    activeSegmentId,
    ready,
    error,
    play,
    pause,
    toggle,
    seek,
    playSegment,
    playRange,
  };
}
