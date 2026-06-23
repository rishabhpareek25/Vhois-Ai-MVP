import { useState, useRef, useEffect, useCallback, memo } from "react";
import { IconRecord, IconStop } from "../components/icons/Icons";
import { LANGUAGES } from "../constants";
import { useAuth } from "../auth/AuthProvider";
import { useLiveStreamActivity } from "../context/LiveStreamActivityContext";

type StreamEvent = {
  id: string;
  type: "system" | "speaker_start" | "speaker_end" | "transcript";
  speaker?: string;
  text?: string;
  timestamp: number;
};

const SPEAKER_COLORS = [
  "#4f46e5", // Indigo
  "#10b981", // Emerald
  "#f59e0b", // Amber
  "#ef4444", // Red
  "#8b5cf6", // Violet
  "#ec4899", // Pink
  "#06b6d4", // Cyan
  "#f97316"  // Orange
];

function getSpeakerColor(speaker: string | undefined | null) {
  if (!speaker) return SPEAKER_COLORS[0];
  let hash = 0;
  for (let i = 0; i < speaker.length; i++) {
    hash = speaker.charCodeAt(i) + ((hash << 5) - hash);
  }
  return SPEAKER_COLORS[Math.abs(hash) % SPEAKER_COLORS.length];
}

const TranscriptItem = memo(({ evt }: { evt: StreamEvent }) => {
  const sColor = getSpeakerColor(evt.speaker);
  return (
    <div className="feed-item transcript-item live-transcript-item">
      <div className="transcript-speaker" style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
        <span className="ts-avatar" style={{ backgroundColor: sColor, width: "32px", height: "32px", fontSize: "0.8rem", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", fontWeight: 600, boxShadow: `0 0 10px ${sColor}40` }}>
          {evt.speaker?.slice(0, 2).toUpperCase()}
        </span>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span className="ts-name" style={{ color: "var(--text)", fontWeight: 600, fontSize: "0.9rem" }}>
            {evt.speaker}
          </span>
          <span className="ts-time" style={{ color: "var(--text-muted)", fontSize: "0.7rem", fontFamily: "var(--font-mono)" }}>
            {new Date(evt.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        </div>
      </div>
      <div className="transcript-bubble premium-bubble">
        {evt.text}
      </div>
    </div>
  );
});

type Props = {
  onBack?: () => void;
};

export function LiveStreamPage({ onBack }: Props) {
  const { config } = useAuth();
  const { setActivity, registerStop } = useLiveStreamActivity();
  const [language, setLanguage] = useState("");
  const [captureMode, setCaptureMode] = useState<"mic" | "system" | "both">("both");
  const [langError, setLangError] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<StreamEvent[]>([]);
  const [activeSpeaker, setActiveSpeaker] = useState<string | null>(null);
  const [partialText, setPartialText] = useState<string | null>(null);

  // Copilot State
  const [isAiEnabled, setIsAiEnabled] = useState(false);
  const [copilotSuggestion, setCopilotSuggestion] = useState<string | null>(null);
  const [isCopilotLoading, setIsCopilotLoading] = useState(false);
  const recentTranscriptRef = useRef<string[]>([]);

  // Audio References
  const wsRef = useRef<WebSocket | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  // Visualizer References
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [isUploading, setIsUploading] = useState(false);

  const feedEndRef = useRef<HTMLDivElement | null>(null);

  // Auto-scroll to bottom of feed
  useEffect(() => {
    // Use 'auto' instead of 'smooth' to prevent animation queueing/lag during high-frequency updates
    feedEndRef.current?.scrollIntoView({ behavior: "auto" });
  }, [events, activeSpeaker, partialText]);

  const drawVisualizer = useCallback(() => {
    if (!analyserRef.current || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Handle high-DPI displays for sharp canvas
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const analyser = analyserRef.current;
    const bufferLength = analyser.frequencyBinCount;
    const dataArray = new Uint8Array(bufferLength);

    const draw = () => {
      animationFrameRef.current = requestAnimationFrame(draw);
      analyser.getByteFrequencyData(dataArray);

      ctx.clearRect(0, 0, rect.width, rect.height);

      const barWidth = (rect.width / bufferLength) * 2.5;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const barHeight = (dataArray[i] / 255) * rect.height * 0.8; // scale to canvas
        ctx.fillStyle = `rgba(139, 92, 246, ${dataArray[i] / 255})`; // purple glow
        ctx.fillRect(x, rect.height - barHeight, barWidth, barHeight);
        x += barWidth + 1;
      }
    };
    draw();
  }, []);

  const checkAndTriggerCopilot = useCallback(async (text: string, isPartial: boolean = false) => {
    if (!isAiEnabled) return;

    if (!isPartial) {
      recentTranscriptRef.current.push(text);
      if (recentTranscriptRef.current.length > 8) {
        recentTranscriptRef.current.shift(); // keep last 8 messages for context
      }
    }

    const lower = text.toLowerCase();
    const isTrigger = lower.includes("let me check") || 
                      lower.includes("let me confirm") ||
                      lower.includes("is it") ||
                      lower.includes("database") ||
                      lower.includes("look this up") ||
                      lower.includes("can you tell me");
    
    if (isTrigger && !isCopilotLoading) {
      setIsCopilotLoading(true);
      setCopilotSuggestion(""); // clear previous
      
      const contextArray = [...recentTranscriptRef.current];
      if (isPartial) {
        contextArray.push(text);
      }
      const context = contextArray.join("\n");
      try {
        const res = await fetch(`/api/live/suggest`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ context })
        });
        
        if (res.body) {
          const reader = res.body.getReader();
          const decoder = new TextDecoder("utf-8");
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, { stream: true });
            const lines = chunk.split("\n");
            for (const line of lines) {
              if (line.startsWith("data: ") && !line.includes("[DONE]")) {
                const delta = line.slice(6);
                setCopilotSuggestion(prev => (prev || "") + delta);
              }
            }
          }
        }
      } catch (e) {
        console.error("Copilot error:", e);
      } finally {
        setIsCopilotLoading(false);
      }
    }
  }, [isAiEnabled, isCopilotLoading, config]);

  const logEvent = useCallback((event: Omit<StreamEvent, "id" | "timestamp">) => {
    setEvents((prev) => [
      ...prev,
      {
        ...event,
        id: Math.random().toString(36).slice(2, 9),
        timestamp: Date.now(),
      },
    ]);
  }, []);

  const stopStreaming = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (processorRef.current && audioCtxRef.current) {
      processorRef.current.disconnect();
      audioCtxRef.current.close().catch(() => {});
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      if ((streamRef.current as any)._originalStreams) {
        (streamRef.current as any)._originalStreams.forEach((s: MediaStream) => s.getTracks().forEach(t => t.stop()));
      }
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    
    processorRef.current = null;
    audioCtxRef.current = null;
    analyserRef.current = null;
    streamRef.current = null;
    
    setIsStreaming(false);
    setActiveSpeaker(null);
    setPartialText(null);
    logEvent({ type: "system", text: "Stopped streaming." });
  }, [logEvent]);

  const startStreaming = useCallback(async () => {
    if (!language) {
      setLangError(true);
      setError("Please select a language before starting.");
      return;
    }
    setLangError(false);
    const streamApiKey = config?.liveStreamApiKey || "dev-client-key";
    
    setError(null);
    setEvents([]); // Clear previous events
    setCopilotSuggestion(null);
    setAudioBlob(null);
    audioChunksRef.current = [];
    recentTranscriptRef.current = [];
    
    // Determine base URL (replace http:// or https:// with ws:// or wss://)
    let baseUrl = config?.liveStreamUrl || "";
    if (baseUrl) {
      baseUrl = baseUrl.replace(/^http/, "ws");
    } else {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const host = window.location.hostname === "localhost" ? "localhost:8000" : window.location.host;
      baseUrl = `${protocol}//${host}`;
    }
    
    const wsUrl = `${baseUrl}/v1/pipeline/stream?api_key=${encodeURIComponent(streamApiKey)}&language=${encodeURIComponent(language)}&task=transcribe`;

    logEvent({ type: "system", text: `Connecting to Vhois.ai Streaming Server...` });
    
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = async () => {
        logEvent({ type: "system", text: "WebSocket Connected! Requesting microphone access..." });
        setIsStreaming(true);
        
        try {
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          const audioContext = new AudioContextClass({ sampleRate: 16000 });
          audioCtxRef.current = audioContext;
          
          if (audioContext.state === 'suspended') {
            await audioContext.resume();
          }

          const analyser = audioContext.createAnalyser();
          analyser.fftSize = 128;
          analyserRef.current = analyser;
          
          const processor = audioContext.createScriptProcessor(2048, 1, 1);
          processorRef.current = processor;
          
          let sampleBuffer = new Float32Array(0);
          processor.onaudioprocess = (e) => {
            if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
            const inputData = e.inputBuffer.getChannelData(0);
            
            const newBuffer = new Float32Array(sampleBuffer.length + inputData.length);
            newBuffer.set(sampleBuffer);
            newBuffer.set(inputData, sampleBuffer.length);
            sampleBuffer = newBuffer;
            
            while (sampleBuffer.length >= 1600) {
              const chunk = sampleBuffer.slice(0, 1600);
              wsRef.current.send(chunk.buffer);
              sampleBuffer = sampleBuffer.slice(1600);
            }
          };
          
          processor.connect(audioContext.destination);

          let finalStream: MediaStream;
          
          const sysAudioConstraints = {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          };

          if (captureMode === "system") {
            const sysStream = await navigator.mediaDevices.getDisplayMedia({ audio: sysAudioConstraints, video: true });
            if (sysStream.getAudioTracks().length === 0) {
              sysStream.getTracks().forEach(t => t.stop());
              throw new Error("No system audio found! You must toggle 'Share tab audio' in the browser prompt.");
            }
            const source = audioContext.createMediaStreamSource(sysStream);
            source.connect(analyser);
            source.connect(processor);
            finalStream = sysStream;
            (finalStream as any)._originalStreams = [sysStream];
            
          } else if (captureMode === "both") {
            const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            const sysStream = await navigator.mediaDevices.getDisplayMedia({ audio: sysAudioConstraints, video: true });
            
            if (sysStream.getAudioTracks().length === 0) {
              micStream.getTracks().forEach(t => t.stop());
              sysStream.getTracks().forEach(t => t.stop());
              throw new Error("No system audio found! You must toggle 'Share tab audio' in the browser prompt.");
            }
            
            if (micStream.getAudioTracks().length > 0) {
              const micSource = audioContext.createMediaStreamSource(micStream);
              micSource.connect(analyser);
              micSource.connect(processor);
            }
            if (sysStream.getAudioTracks().length > 0) {
              const sysSource = audioContext.createMediaStreamSource(sysStream);
              sysSource.connect(analyser);
              sysSource.connect(processor);
            }
            
            const dest = audioContext.createMediaStreamDestination();
            if (micStream.getAudioTracks().length > 0) audioContext.createMediaStreamSource(micStream).connect(dest);
            if (sysStream.getAudioTracks().length > 0) audioContext.createMediaStreamSource(sysStream).connect(dest);
            
            finalStream = dest.stream;
            (finalStream as any)._originalStreams = [micStream, sysStream];
            
          } else {
            const micStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
            const source = audioContext.createMediaStreamSource(micStream);
            source.connect(analyser);
            source.connect(processor);
            finalStream = micStream;
            (finalStream as any)._originalStreams = [finalStream];
          }
          
          streamRef.current = finalStream;

          try {
            const mediaRecorder = new MediaRecorder(finalStream, { mimeType: 'audio/webm' });
            mediaRecorderRef.current = mediaRecorder;
            mediaRecorder.ondataavailable = (e) => {
              if (e.data.size > 0) {
                audioChunksRef.current.push(e.data);
              }
            };
            mediaRecorder.onstop = () => {
              const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
              setAudioBlob(blob);
            };
            mediaRecorder.start(1000);
          } catch (e) {
            console.warn("MediaRecorder not supported for audio/webm, skipping recording.", e);
          }
          
          drawVisualizer(); // Start visualizer loop
          
          logEvent({ type: "system", text: "Streaming live audio to Vhois.ai servers..." });

        } catch (err: any) {
          logEvent({ type: "system", text: `Microphone access error: ${err.message}` });
          stopStreaming();
        }
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === "diarization_speaker_start") {
            const speaker = data.data.speaker;
            setActiveSpeaker(speaker);
          } else if (data.type === "diarization_speaker_end") {
            setActiveSpeaker(null);
          } else if (data.type === "transcription_partial") {
            if (data.data.speaker) setActiveSpeaker(data.data.speaker);
            setPartialText(data.data.text);
            checkAndTriggerCopilot(data.data.text, true); // Check partial instantly!
          } else if (data.type === "transcription_final") {
            const transcriptText = data.data.text;
            logEvent({ 
              type: "transcript", 
              speaker: data.data.speaker, 
              text: transcriptText 
            });
            setPartialText(null);
            checkAndTriggerCopilot(transcriptText, false); // Add to context
          }
        } catch (e) {
          console.warn("Unknown WS Data:", event.data);
        }
      };

      ws.onclose = () => {
        if (isStreaming) {
          logEvent({ type: "system", text: "WebSocket Disconnected unexpectedly." });
          stopStreaming();
        }
      };
      
      ws.onerror = () => {
        setError("WebSocket Error. Check API Key and server logs.");
        logEvent({ type: "system", text: "WebSocket Error." });
        stopStreaming();
      };

    } catch (err: any) {
      setError(`Failed to connect: ${err.message}`);
    }
  }, [config, language, logEvent, stopStreaming, isStreaming, checkAndTriggerCopilot, drawVisualizer]);

  useEffect(() => {
    registerStop(stopStreaming);
    return () => registerStop(null);
  }, [registerStop, stopStreaming]);

  useEffect(() => {
    setActivity({
      isStreaming,
      isUploading,
      eventCount: events.filter((e) => e.type === "transcript").length,
    });
  }, [isStreaming, isUploading, events, setActivity]);

  return (
    <div className="cap-page live-stream-page">
      <header className="cap-header">
        {onBack ? (
          <button type="button" className="back-link" onClick={onBack}>
            <span style={{ visibility: "hidden", display: "inline-flex" }}><IconRecord size={14} /></span> Library
          </button>
        ) : (
          <div className="live-head-title">
            <h1 className="cap-config-title" style={{ margin: 0 }}>Live Studio Ultimate</h1>
          </div>
        )}
      </header>

      <div className="cap-workspace" style={{ gap: "1.5rem", padding: "0 1.5rem 1.5rem 1.5rem" }}>
        
        {/* Left Horizontal Section: Visualizer & Controls */}
        <aside className="cap-config" style={{ display: "flex", flexDirection: "column", padding: "0" }}>
          <div className="cap-config-head">
            <div>
              <h2 className="cap-config-title">Studio Controls</h2>
              <p className="cap-config-sub">Real-time capturing & AI options</p>
            </div>
          </div>

          <div className="cap-config-block">
            <div className="ultimate-visualizer-wrap" style={{ height: "120px", marginBottom: "1.5rem", borderRadius: "8px", overflow: "hidden", background: "rgba(0,0,0,0.2)", position: "relative" }}>
              {!isStreaming && <div className="visualizer-placeholder" style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)", fontSize: "0.8rem", letterSpacing: "0.05em" }}>AUDIO WAVES STANDBY</div>}
              <canvas ref={canvasRef} className="audio-visualizer-canvas" style={{ width: "100%", height: "100%" }} />
            </div>
          </div>

          <div className="cap-config-block">
            <label className="cap-config-label">AI Copilot</label>
            <div className="cap-speaker-modes">
              <button
                type="button"
                className={`cap-speaker-mode ${isAiEnabled ? "active" : ""}`}
                onClick={() => setIsAiEnabled(!isAiEnabled)}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", padding: "1rem", borderRadius: "10px", background: isAiEnabled ? "rgba(124, 92, 255, 0.1)" : "var(--bg-surface)", border: `1px solid ${isAiEnabled ? "var(--accent)" : "var(--border)"}` }}
              >
                <span className="cap-speaker-mode-text" style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", gap: "0.25rem" }}>
                  <strong style={{ fontSize: "1rem", color: isAiEnabled ? "var(--text)" : "var(--text-muted)" }}>{isAiEnabled ? "Enabled" : "Disabled"}</strong>
                  <span style={{ fontSize: "0.85rem", color: "var(--text-dim)" }}>Real-time suggestions</span>
                </span>
                <div style={{ width: "20px", height: "20px", borderRadius: "50%", border: `2px solid ${isAiEnabled ? "var(--accent)" : "var(--text-muted)"}`, display: "flex", alignItems: "center", justifyContent: "center", transition: "all 0.2s" }}>
                  {isAiEnabled && <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "var(--accent)" }} />}
                </div>
              </button>
            </div>
          </div>

          <div className={`cap-config-block ${langError ? "cap2-field-error" : ""}`}>
            <label className="cap-config-label" htmlFor="language">Language <em className="cap2-required">Required</em></label>
            <select
              id="language"
              className="cap-config-select"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                if (e.target.value) setLangError(false);
              }}
              disabled={isStreaming}
              aria-invalid={langError}
            >
              <option value="">Select language…</option>
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>{lang.label}</option>
              ))}
            </select>
            {langError && <span className="cap2-field-msg">Please select a language.</span>}
          </div>

          <div className="cap-config-block">
            <label className="cap-config-label" htmlFor="captureMode">Capture Source</label>
            <select
              id="captureMode"
              className="cap-config-select"
              value={captureMode}
              onChange={(e) => setCaptureMode(e.target.value as "mic" | "system" | "both")}
              disabled={isStreaming}
            >
              <option value="mic">Microphone Only</option>
              <option value="system">Meeting/Tab Audio Only</option>
              <option value="both">Both (Mic + Meeting Audio)</option>
            </select>
          </div>

          <div className="visualizer-container" style={{ marginTop: "auto" }}>
            {error && <div className="live-error-box" style={{ background: "rgba(248, 113, 113, 0.1)", color: "var(--danger)", padding: "1rem", borderRadius: "8px", fontSize: "0.85rem", marginBottom: "1rem" }}>{error}</div>}
          </div>

          <footer className="cap-footer" style={{ border: "none", padding: "0", height: "auto", flexDirection: "column", gap: "0.75rem", alignItems: "stretch" }}>
            <button
              type="button"
              className={`btn btn-block ${isStreaming ? "btn-stop-cap" : "btn-record-cap"}`}
              onClick={isStreaming ? stopStreaming : startStreaming}
              style={{ minHeight: '48px', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.65rem', margin: 0 }}
            >
              {isStreaming ? (
                <><IconStop size={18} /> Hold Waves</>
              ) : (
                <><IconRecord size={18} /> Start Recording</>
              )}
            </button>
            {audioBlob && !isStreaming && (
              <button 
                className="btn btn-primary btn-block btn-cap-go"
                style={{ minHeight: '48px', fontSize: '1rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.65rem', margin: 0 }}
                onClick={async () => {
                  if (!audioBlob || events.length === 0) return;
                  setIsUploading(true);
                  try {
                    const { request } = await import("../api/client");
                    const transcriptEvents = events.filter(e => e.type === "transcript");
                    const t0 = transcriptEvents.length > 0 ? transcriptEvents[0].timestamp : Date.now();
                    
                    const payload = {
                      fileName: "live_stream.webm",
                      language: language,
                      transcript: transcriptEvents.map((e) => ({
                        speaker: e.speaker || "SPEAKER_00",
                        displaySpeaker: e.speaker || "SPEAKER_00",
                        text: e.text || "",
                        startLabel: "00:00",
                        endLabel: "00:01",
                        start: Math.max(0, (e.timestamp - t0) / 1000),
                        end: Math.max(0, ((e.timestamp - t0) / 1000) + 1.0),
                      }))
                    };

                    const data = await request<any>("/jobs/import-live", {
                      method: "POST",
                      body: JSON.stringify(payload),
                    });
                    
                    const uploadRes = await fetch(data.uploadUrl, {
                      method: "PUT",
                      headers: { "Content-Type": "audio/webm" },
                      body: audioBlob,
                    });

                    if (!uploadRes.ok) throw new Error("Failed to upload audio to S3");

                    setAudioBlob(null);
                    setEvents([]);
                    if (onBack) onBack();
                  } catch (err) {
                    console.error(err);
                    alert("Failed to add to library. Check console.");
                  } finally {
                    setIsUploading(false);
                  }
                }}
                disabled={isUploading}
              >
                {isUploading ? "Uploading..." : "Add to Library"}
              </button>
            )}
          </footer>
        </aside>

        {/* Right Stage Section */}
        <div className="cap-main" style={{ display: "flex", flexDirection: "row", padding: 0 }}>
          
          {/* Transcript Feed */}
          <div className="live-stream-panel feed-panel" style={{ flex: 1, display: "flex", flexDirection: "column", padding: "0" }}>
            <div className="cap-main-head-copy" style={{ marginBottom: "1rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <h2 className="cap-config-title">Live Transcript</h2>
                <p className="cap-config-sub">Real-time speaker diarization</p>
              </div>
              <div className="status-indicator">
                <span className={`status-dot ${isStreaming ? "is-live" : ""}`} />
                <span className="status-text">{isStreaming ? "LIVE" : "OFFLINE"}</span>
              </div>
            </div>
              
            <div className="feed-timeline live-timeline-container" style={{ flex: 1, position: "relative", overflowY: "auto", paddingLeft: "1rem", paddingTop: "2rem", paddingBottom: "2rem" }}>
              {(events.some(e => e.type === "transcript") || isStreaming) && <div className="live-timeline-line" style={{ top: "3rem", bottom: "2rem" }} />}
              {events.length === 0 && (
                <div className="feed-empty-state" style={{ marginTop: "4rem" }}>
                  <div className="empty-icon-wrap" style={{ width: "64px", height: "64px", borderRadius: "50%", background: "var(--bg-surface)", border: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1rem", color: "var(--text-dim)" }}>
                    <IconRecord size={24} className="empty-icon" />
                  </div>
                  <p>Ready to stream. Click start to begin capturing audio.</p>
                </div>
              )}
              
              {events.map((evt) => {
                if (evt.type === "system") {
                  return (
                    <div key={evt.id} className="feed-item system-item" style={{ position: "relative", zIndex: 2, padding: "0.5rem 0", display: "flex", justifyContent: "center" }}>
                      <span className="system-text" style={{ fontSize: "0.75rem", fontFamily: "var(--font-mono)", color: "var(--text-dim)", background: "var(--bg-surface)", padding: "0.25rem 0.75rem", borderRadius: "12px", border: "1px solid var(--border)" }}>{evt.text}</span>
                    </div>
                  );
                }
                if (evt.type === "speaker_start" || evt.type === "speaker_end") {
                  return null; 
                }
                if (evt.type === "transcript") {
                  return <TranscriptItem key={evt.id} evt={evt} />;
                }
                return null;
              })}
              
              {/* Active speaker typing indicator simulation */}
              {isStreaming && activeSpeaker && (
                <div className="feed-item transcript-item is-typing live-transcript-item">
                  <div className="transcript-speaker">
                    <span className="ts-avatar" style={{ backgroundColor: getSpeakerColor(activeSpeaker) }}>
                      {activeSpeaker.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="ts-name" style={{ color: getSpeakerColor(activeSpeaker) }}>
                      {activeSpeaker}
                    </span>
                  </div>
                  <div className="transcript-bubble typing-bubble premium-bubble">
                    {partialText ? (
                      <span style={{ fontStyle: 'italic', color: 'var(--text-secondary, #666)' }}>
                        {partialText}
                        <span className="typing-dot" style={{ marginLeft: 8 }} />
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                      </span>
                    ) : (
                      <>
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                      </>
                    )}
                  </div>
                </div>
              )}
              <div ref={feedEndRef} className="feed-end" />
            </div>
          </div>

          {/* AI Copilot Suggestions */}
          {isAiEnabled && (
            <div className="live-stream-panel copilot-panel" style={{ width: "340px", borderLeft: "1px solid var(--border)", paddingLeft: "1.5rem", display: "flex", flexDirection: "column" }}>
              <div className="cap-main-head-copy" style={{ marginBottom: "1rem" }}>
                <div>
                  <h2 className="cap-config-title">AI Copilot</h2>
                  <p className="cap-config-sub">Contextual intelligence</p>
                </div>
              </div>
              <div className="copilot-body" style={{ flex: 1, overflowY: "auto" }}>
                {isCopilotLoading && !copilotSuggestion && (
                  <div className="copilot-loading-pulse" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", height: "200px", color: "var(--accent)" }}>
                    <div className="loader-ring" style={{ width: "30px", height: "30px", marginBottom: "1rem", borderTopColor: "var(--accent)" }}></div>
                    <p style={{ fontSize: "0.85rem", fontWeight: 500 }}>Fetching suggestion...</p>
                  </div>
                )}

                {copilotSuggestion && (
                  <div className="copilot-suggestion-card" style={{ background: "linear-gradient(145deg, rgba(124, 92, 255, 0.1), rgba(0, 207, 255, 0.05))", border: "1px solid rgba(124, 92, 255, 0.2)", padding: "1.25rem", borderRadius: "12px", boxShadow: "0 8px 24px rgba(0,0,0,0.1)" }}>
                    <h3 style={{ fontSize: "0.85rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--accent)", marginBottom: "0.75rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--accent)", boxShadow: "0 0 8px var(--accent)" }}></span>
                      Suggested Answer
                    </h3>
                    <div className="copilot-text" style={{ fontSize: "0.95rem", lineHeight: 1.6, color: "var(--text)" }} dangerouslySetInnerHTML={{ __html: copilotSuggestion.replace(/\n/g, '<br/>') }} />
                  </div>
                )}

                {!isCopilotLoading && !copilotSuggestion && (
                  <div className="copilot-empty" style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", height: "200px", color: "var(--text-dim)", padding: "0 1rem" }}>
                    <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" style={{ marginBottom: "1rem", opacity: 0.5 }}>
                      <path d="M12 2a10 10 0 1 0 10 10H12V2Z"/>
                      <path d="M12 12 2.1 7.1"/>
                      <path d="M12 12l4.1 8.9"/>
                    </svg>
                    <p style={{ fontSize: "0.9rem", lineHeight: 1.5 }}>AI Copilot will automatically suggest answers here when you say things like <em style={{ color: "var(--text-muted)" }}>"let me look this up"</em> or ask a question.</p>
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
