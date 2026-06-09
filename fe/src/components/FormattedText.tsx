import type { ReactNode } from "react";
import { parseMarkdownSegments } from "../utils/markdownRender";

/** Fix common LLM markdown mistakes before render. */
function normalizeMarkdown(source: string): string {
  return source
    .split("\n")
    .map((line) => {
      let l = line;
      l = l.replace(/(?<!\*)\*([^*\n]+?)\*\*(?!\*)/g, "**$1**");
      l = l.replace(/(?<!\*)\*\*([^*\n]+?)\*(?!\*)/g, "**$1**");
      l = l.replace(/([^*\s])\*([.!?]?\s*)$/, "$1$2");
      l = l.replace(/^(\s*)\*([A-Z][^*]+)$/, "$1**$2**");
      return l;
    })
    .join("\n");
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|__[^_]+__|_[^_]+_)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  let i = 0;

  while ((match = re.exec(text)) !== null) {
    if (match.index > last) {
      nodes.push(text.slice(last, match.index));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(<strong key={`${keyPrefix}-b${i++}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(<em key={`${keyPrefix}-i${i++}`}>{token.slice(1, -1)}</em>);
    } else if (token.startsWith("__") && token.endsWith("__")) {
      nodes.push(<strong key={`${keyPrefix}-b${i++}`}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith("_") && token.endsWith("_")) {
      nodes.push(<em key={`${keyPrefix}-i${i++}`}>{token.slice(1, -1)}</em>);
    } else {
      nodes.push(token);
    }
    last = match.index + token.length;
  }

  if (last < text.length) {
    nodes.push(text.slice(last));
  }

  return nodes.length ? nodes : [text];
}

function renderHeading(level: number, content: string, key: string) {
  const Tag = (`h${Math.min(level + 2, 6)}` as "h3" | "h4" | "h5" | "h6");
  return (
    <Tag key={key} className={`formatted-heading formatted-h${level}`}>
      {renderInline(content, key)}
    </Tag>
  );
}

export function FormattedText({ text }: { text: string }) {
  const segments = parseMarkdownSegments(normalizeMarkdown(text));

  return (
    <div className="formatted-text">
      {segments.map((seg, si) => {
        if (seg.kind === "heading") {
          return renderHeading(seg.level, seg.text, `h-${si}`);
        }
        if (seg.kind === "list") {
          return (
            <ul key={`l-${si}`} className="formatted-list">
              {seg.items.map((item, li) => (
                <li key={li}>{renderInline(item, `${si}-${li}`)}</li>
              ))}
            </ul>
          );
        }
        if (seg.kind === "table") {
          return (
            <div key={`t-${si}`} className="formatted-table-wrap">
              <table className="formatted-table">
                <thead>
                  <tr>
                    {seg.headers.map((h, hi) => (
                      <th key={hi}>{renderInline(h, `${si}-th-${hi}`)}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {seg.rows.map((row, ri) => (
                    <tr key={ri}>
                      {row.map((cell, ci) => (
                        <td key={ci}>{renderInline(cell, `${si}-${ri}-${ci}`)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (seg.kind === "quote") {
          return (
            <blockquote key={`q-${si}`} className="formatted-quote">
              {renderInline(seg.text, `q-${si}`)}
            </blockquote>
          );
        }
        return (
          <p key={`p-${si}`}>{renderInline(seg.text, `p-${si}`)}</p>
        );
      })}
    </div>
  );
}
