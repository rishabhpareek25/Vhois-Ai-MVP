import { useState } from "react";

type Props = {
  placeholder: string;
  templates: { label: string; prompt: string }[];
  busy?: boolean;
  onGenerate: (prompt: string) => void;
};

export function PromptStudio({ placeholder, templates, busy, onGenerate }: Props) {
  const [prompt, setPrompt] = useState("");
  return (
    <div className="prompt-studio">
      <p className="prompt-studio-label">✦ Ask AI anything about this meeting</p>
      <div className="prompt-templates">
        {templates.map((t) => (
          <button key={t.label} type="button" className="chip-btn" disabled={busy} onClick={() => setPrompt(t.prompt)}>
            {t.label}
          </button>
        ))}
      </div>
      <textarea
        className="prompt-input"
        rows={2}
        placeholder={placeholder}
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
      />
      <button type="button" className="btn btn-sm prompt-generate-btn" disabled={busy || !prompt.trim()} onClick={() => onGenerate(prompt.trim())}>
        {busy ? "Generating…" : "Generate"}
      </button>
    </div>
  );
}
