import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getRawJson } from "../api/client";
import { Loader } from "./Loader";
import type { TranscriptResponse } from "../types";
import { copyText, downloadFile, transcriptToDocText, transcriptToTxt } from "../utils/export";

type PreviewType = "json" | "transcript" | "formatted";

const PREVIEWS: { id: PreviewType; label: string; icon: string }[] = [
  { id: "json", label: "Source JSON", icon: "{ }" },
  { id: "transcript", label: "Transcript", icon: "≡" },
  { id: "formatted", label: "Formatted", icon: "◈" },
];

type Props = {
  jobId: string;
  fileName: string;
  transcript: TranscriptResponse | null;
};

export function RawDataPanel({ jobId, fileName, transcript }: Props) {
  const [rawJson, setRawJson] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<PreviewType>("transcript");
  const [copied, setCopied] = useState(false);
  const [dlOpen, setDlOpen] = useState(false);
  const dlRef = useRef<HTMLDivElement>(null);

  const base = fileName.replace(/\.[^.]+$/, "") || "transcript";
  const segments = transcript?.transcript ?? [];
  const hasTranscript = segments.length > 0;

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await getRawJson(jobId);
      setRawJson(JSON.stringify(res.data, null, 2));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (preview === "json" && rawJson) return;
    if (preview !== "json" && !hasTranscript && rawJson) setPreview("json");
  }, [hasTranscript, rawJson, preview]);

  useEffect(() => {
    if (!dlOpen) return;
    const close = (e: MouseEvent) => {
      if (dlRef.current && !dlRef.current.contains(e.target as Node)) setDlOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [dlOpen]);

  const content = useMemo(() => {
    if (preview === "json") return rawJson;
    if (preview === "formatted") return transcriptToDocText(segments, base);
    return transcriptToTxt(segments, base);
  }, [preview, rawJson, segments, base]);

  const canShow = preview === "json" ? Boolean(rawJson) : hasTranscript;
  const isCode = preview === "json";

  const downloads = [
    { label: "Source JSON", ext: "json", mime: "application/json", text: rawJson, ok: Boolean(rawJson) },
    { label: "Transcript TXT", ext: "txt", text: transcriptToTxt(segments, base), ok: hasTranscript },
    { label: "Formatted doc", ext: "doc.txt", text: transcriptToDocText(segments, base), ok: hasTranscript },
  ];

  const doCopy = async () => {
    if (!content) return;
    await copyText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="export-studio">
      <div className="export-head">
        <div className="export-preview-tabs" role="tablist">
          {PREVIEWS.map((p) => {
            const disabled = p.id === "json" ? !rawJson && loading : !hasTranscript;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={preview === p.id}
                className={`export-tab ${preview === p.id ? "active" : ""}`}
                disabled={disabled}
                onClick={() => setPreview(p.id)}
              >
                <span className="export-tab-icon">{p.icon}</span>
                <span>{p.label}</span>
              </button>
            );
          })}
        </div>

        <div className="export-dl-wrap" ref={dlRef}>
          <button
            type="button"
            className="btn btn-ghost btn-sm export-dl-btn"
            disabled={!rawJson && !hasTranscript}
            onClick={(e) => { e.stopPropagation(); setDlOpen((v) => !v); }}
          >
            Download ▾
          </button>
          {dlOpen && (
            <div className="export-dl-menu">
              {downloads.filter((d) => d.ok).map((d) => (
                <button
                  key={d.ext}
                  type="button"
                  className="export-dl-item"
                  onClick={() => {
                    downloadFile(d.text, `${base}.${d.ext}`, d.mime);
                    setDlOpen(false);
                  }}
                >
                  {d.label}
                  <span className="export-dl-ext">.{d.ext}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="export-viewport">
        <div className="export-viewport-bar">
          <span className="export-viewport-label">{PREVIEWS.find((p) => p.id === preview)?.label}</span>
          <button
            type="button"
            className="export-copy-btn"
            disabled={!canShow || loading}
            onClick={() => void doCopy()}
          >
            {copied ? "✓ Copied" : "Copy"}
          </button>
        </div>

        {loading && !rawJson && !hasTranscript ? (
          <div className="export-viewport-body"><Loader label="Loading source data…" /></div>
        ) : error && !rawJson ? (
          <div className="export-viewport-body export-error">
            <p>{error}</p>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>Retry</button>
          </div>
        ) : !canShow ? (
          <div className="export-viewport-body export-empty">
            {preview === "json" ? "Source data not available yet." : "Transcript not ready — check back after processing."}
          </div>
        ) : (
          <pre className={`export-code ${isCode ? "export-code-json" : "export-code-text"}`}>{content}</pre>
        )}
      </div>
    </div>
  );
}
