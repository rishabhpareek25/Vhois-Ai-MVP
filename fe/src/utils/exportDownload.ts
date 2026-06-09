import { jsPDF } from "jspdf";
import { Document, Packer, Paragraph, TextRun, HeadingLevel } from "docx";
import type { ExportFormatKey, ExportPayload } from "../types/export";
import { DEFAULT_EXPORT_OPTIONS, EXPORT_FORMAT_CARDS } from "../types/export";
import {
  buildCsvExport,
  buildExportFilename,
  buildJsonExport,
  buildMarkdownExport,
  buildTextExport,
} from "./exportBuilders";
import { downloadFile } from "./export";
import { markdownToPlainText } from "./markdownRender";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function textToPdfBlob(text: string, options: ExportPayload["options"]): Blob {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const margin = 14;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const maxW = pageW - margin * 2;
  const lineH = 5;
  let y = margin;
  let pageNum = 1;

  const addFooter = () => {
    if (options.includePageNumbers) {
      doc.setFontSize(8);
      doc.setTextColor(120);
      doc.text(`Page ${pageNum}`, pageW / 2, pageH - 8, { align: "center" });
      doc.setTextColor(0);
      doc.setFontSize(10);
    }
    if (options.includeBranding) {
      doc.setFontSize(7);
      doc.setTextColor(100);
      doc.text("Vhois.ai", margin, pageH - 8);
      doc.setTextColor(0);
      doc.setFontSize(10);
    }
  };

  const lines = doc.splitTextToSize(text, maxW);
  for (const line of lines) {
    if (y > pageH - margin - 10) {
      addFooter();
      doc.addPage();
      pageNum++;
      y = margin;
    }
    doc.text(line, margin, y);
    y += lineH;
  }
  addFooter();
  return doc.output("blob");
}

function markdownToDocxParagraphs(md: string): Paragraph[] {
  const paragraphs: Paragraph[] = [];
  for (const raw of md.split("\n")) {
    const line = raw.trimEnd();
    if (!line.trim()) {
      paragraphs.push(new Paragraph({ children: [new TextRun("")] }));
      continue;
    }
    if (line.startsWith("# ")) {
      paragraphs.push(new Paragraph({ text: line.slice(2), heading: HeadingLevel.HEADING_1 }));
    } else if (line.startsWith("## ")) {
      paragraphs.push(new Paragraph({ text: line.slice(3), heading: HeadingLevel.HEADING_2 }));
    } else if (line.startsWith("### ")) {
      paragraphs.push(new Paragraph({ text: line.slice(4), heading: HeadingLevel.HEADING_3 }));
    } else if (line.startsWith("- ") || line.startsWith("• ")) {
      paragraphs.push(new Paragraph({ text: line.replace(/^[-•]\s*/, ""), bullet: { level: 0 } }));
    } else if (line.startsWith("> ")) {
      paragraphs.push(
        new Paragraph({
          children: [new TextRun({ text: line.slice(2), italics: true })],
          indent: { left: 360 },
        })
      );
    } else {
      paragraphs.push(new Paragraph({ children: [new TextRun(line.replace(/\*\*/g, ""))] }));
    }
  }
  return paragraphs;
}

async function textToDocxBlob(text: string): Promise<Blob> {
  const doc = new Document({
    sections: [{ children: markdownToDocxParagraphs(text) }],
  });
  return Packer.toBlob(doc);
}

export async function downloadExport(payload: ExportPayload, format: ExportFormatKey): Promise<void> {
  const fmt = EXPORT_FORMAT_CARDS.find((f) => f.key === format)!;
  const filename = buildExportFilename(payload.recording, fmt.ext);

  switch (format) {
    case "md": {
      downloadFile(buildMarkdownExport(payload), filename, fmt.mime);
      break;
    }
    case "txt": {
      downloadFile(buildTextExport(payload), filename, fmt.mime);
      break;
    }
    case "json": {
      downloadFile(buildJsonExport(payload), filename, fmt.mime);
      break;
    }
    case "csv": {
      downloadFile(buildCsvExport(payload), filename, fmt.mime);
      break;
    }
    case "pdf": {
      const blob = textToPdfBlob(buildTextExport(payload), payload.options);
      downloadBlob(blob, filename);
      break;
    }
    case "docx": {
      const blob = await textToDocxBlob(buildMarkdownExport(payload));
      downloadBlob(blob, filename);
      break;
    }
    default:
      downloadFile(buildTextExport(payload), filename, "text/plain");
  }
}

export async function downloadFormattedContent(
  format: ExportFormatKey,
  filename: string,
  markdown: string,
  options: ExportPayload["options"] = DEFAULT_EXPORT_OPTIONS
): Promise<void> {
  const fmt = EXPORT_FORMAT_CARDS.find((f) => f.key === format)!;
  const plain = markdownToPlainText(markdown);
  switch (format) {
    case "md":
      downloadFile(markdown, filename.endsWith(".md") ? filename : `${filename}.md`, fmt.mime);
      break;
    case "txt":
      downloadFile(plain, filename.endsWith(".txt") ? filename : `${filename}.txt`, fmt.mime);
      break;
    case "json":
      downloadFile(JSON.stringify({ content: markdown }, null, 2), filename.endsWith(".json") ? filename : `${filename}.json`, fmt.mime);
      break;
    case "csv":
      downloadFile(plain.replace(/\n/g, ","), filename.endsWith(".csv") ? filename : `${filename}.csv`, fmt.mime);
      break;
    case "pdf": {
      const blob = textToPdfBlob(plain, options);
      downloadBlob(blob, filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
      break;
    }
    case "docx": {
      const blob = await textToDocxBlob(markdown);
      downloadBlob(blob, filename.endsWith(".docx") ? filename : `${filename}.docx`);
      break;
    }
    default:
      downloadFile(plain, filename, "text/plain");
  }
}

export function getDownloadLabel(format: ExportFormatKey): string {
  const names: Record<ExportFormatKey, string> = {
    pdf: "Download PDF",
    docx: "Download DOCX",
    txt: "Download TXT",
    csv: "Download CSV",
    json: "Download JSON",
    md: "Download MD",
  };
  return names[format];
}
