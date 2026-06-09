import { FormattedText } from "../FormattedText";
import { getPreviewHeaderMeta } from "../../utils/exportPreview";
import type { ExportPayload } from "../../types/export";

type Props = {
  payload: ExportPayload;
  page: string;
  pageIndex: number;
  totalPages: number;
  variant: "markdown" | "plaintext";
};

export function ExportPreviewDocument({ payload, page, pageIndex, totalPages, variant }: Props) {
  const meta = getPreviewHeaderMeta(payload);
  const showHeader = pageIndex === 0;

  return (
    <article className="exp-doc-page">
      {showHeader && (
        <header className="exp-doc-header">
          <h1>{payload.minutes?.title || "Meeting Minutes"}</h1>
          <p className="exp-doc-filename">{payload.recording.name}</p>
          <div className="exp-doc-meta">
            {meta.slice(1).map((line) => (
              <span key={line}>{line}</span>
            ))}
          </div>
        </header>
      )}
      <div className={`exp-doc-body ${variant === "plaintext" ? "plain" : "rich"}`}>
        {variant === "plaintext" ? (
          <pre className="exp-doc-plaintext">{page}</pre>
        ) : (
          <FormattedText text={page} />
        )}
      </div>
      {payload.options.includePageNumbers && (
        <footer className="exp-doc-footer">Page {pageIndex + 1} of {totalPages}</footer>
      )}
    </article>
  );
}
