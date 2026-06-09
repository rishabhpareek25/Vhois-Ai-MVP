export function isTableRow(line: string): boolean {
  const t = line.trim();
  return t.startsWith("|") && t.endsWith("|") && t.length > 2;
}

export function isTableSeparator(line: string): boolean {
  return /^\|[\s\-:|]+\|$/.test(line.trim());
}

export function parseTableCells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split("|")
    .map((c) => c.trim());
}

export function markdownToPlainText(md: string): string {
  const lines = md.split("\n");
  const out: string[] = [];
  let headers: string[] | null = null;
  let colWidths: number[] = [];

  const padRow = (cells: string[]) => {
    const widths = colWidths.length ? colWidths : cells.map((c) => Math.max(c.length, 8));
    return cells.map((c, i) => c.padEnd(widths[i] ?? 12)).join("  ");
  };

  for (const raw of lines) {
    const t = raw.trim();
    if (!t) {
      out.push("");
      headers = null;
      colWidths = [];
      continue;
    }

    if (t.startsWith("# ")) {
      out.push("");
      out.push(t.slice(2).toUpperCase());
      out.push("");
      headers = null;
      continue;
    }
    if (t.startsWith("## ")) {
      out.push("");
      out.push(t.slice(3));
      out.push("─".repeat(Math.min(52, Math.max(24, t.length - 3))));
      headers = null;
      continue;
    }
    if (t.startsWith("### ")) {
      out.push(t.slice(4));
      headers = null;
      continue;
    }

    if (isTableRow(t)) {
      if (isTableSeparator(t)) continue;
      const cells = parseTableCells(t);
      if (!headers) {
        headers = cells;
        colWidths = cells.map((c) => Math.max(c.length, 8));
        out.push(padRow(cells));
        out.push(colWidths.map((w) => "─".repeat(w)).join("  "));
      } else {
        colWidths = headers.map((h, i) => Math.max(h.length, cells[i]?.length ?? 0, 8));
        out.push(padRow(cells));
      }
      continue;
    }

    headers = null;
    colWidths = [];

    if (t.startsWith("- ")) {
      out.push(`• ${t.slice(2).replace(/\*\*/g, "")}`);
      continue;
    }
    if (t.startsWith("> ")) {
      out.push(`  ${t.slice(2).replace(/\*\*/g, "")}`);
      continue;
    }

    out.push(t.replace(/\*\*/g, ""));
  }

  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

export type MarkdownSegment =
  | { kind: "heading"; level: number; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "table"; headers: string[]; rows: string[][] }
  | { kind: "quote"; text: string }
  | { kind: "para"; text: string };

export function isBulletLine(line: string): boolean {
  return /^[\s]*(?:[-*•]|\d+[.)])\s+/.test(line.trim());
}

export function stripBullet(line: string): string {
  return line.replace(/^[\s]*(?:[-*•]|\d+[.)])\s+/, "").trim();
}

export function isHeadingLine(line: string): boolean {
  return /^#{1,4}\s+/.test(line.trim());
}

export function parseMarkdownSegments(text: string): MarkdownSegment[] {
  const lines = text.trim().split("\n");
  const segments: MarkdownSegment[] = [];
  let listItems: string[] | null = null;
  let tableHeaders: string[] | null = null;
  let tableRows: string[][] = [];

  const flushList = () => {
    if (listItems?.length) {
      segments.push({ kind: "list", items: listItems });
      listItems = null;
    }
  };

  const flushTable = () => {
    if (tableHeaders) {
      segments.push({ kind: "table", headers: tableHeaders, rows: tableRows });
      tableHeaders = null;
      tableRows = [];
    }
  };

  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!trimmed) {
      flushList();
      flushTable();
      continue;
    }

    if (isTableRow(trimmed)) {
      flushList();
      if (isTableSeparator(trimmed)) continue;
      const cells = parseTableCells(trimmed);
      if (!tableHeaders) {
        tableHeaders = cells;
      } else {
        tableRows.push(cells);
      }
      continue;
    }

    flushTable();

    if (isHeadingLine(trimmed)) {
      flushList();
      const m = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (m) segments.push({ kind: "heading", level: m[1].length, text: m[2] });
      continue;
    }

    if (trimmed.startsWith("> ")) {
      flushList();
      segments.push({ kind: "quote", text: trimmed.slice(2) });
      continue;
    }

    if (isBulletLine(trimmed)) {
      if (!listItems) listItems = [];
      listItems.push(stripBullet(trimmed));
      continue;
    }

    flushList();
    segments.push({ kind: "para", text: trimmed });
  }

  flushList();
  flushTable();
  return segments;
}
