import { AlignmentType, Document, ImageRun, Packer, Paragraph, TextRun } from "docx";
import type { PDFDocumentProxy } from "./pdfjs";
import { getTextRuns, type TextRun as Line } from "./textItems";
import type { Matrix } from "./geometry";

const TW = 20; // twips por ponto
const FONT = { Helvetica: "Arial", Times: "Times New Roman", Courier: "Courier New" } as const;

interface Para {
  lines: Line[];
  top: number;
  bottom: number;
  x: number;
  right: number;
}

/** Junta linhas consecutivas com o mesmo estilo e espaçamento normal num parágrafo só. */
function paragraphs(lines: Line[]): Para[] {
  const out: Para[] = [];
  for (const l of lines) {
    const p = out[out.length - 1];
    const prev = p?.lines[p.lines.length - 1];
    const sameStyle = prev && Math.abs(prev.fontSize - l.fontSize) < 0.6 && prev.bold === l.bold && prev.italic === l.italic && prev.font === l.font;
    const gap = prev ? l.y - prev.y : Infinity;
    const aligned = p && Math.abs(l.x - p.x) < Math.max(3, l.fontSize * 0.6);
    if (p && prev && sameStyle && gap > 0 && gap < l.fontSize * 1.65 && aligned) {
      p.lines.push(l);
      p.bottom = l.bottom;
      p.right = Math.max(p.right, l.x + l.width);
    } else {
      out.push({ lines: [l], top: l.top, bottom: l.bottom, x: l.x, right: l.x + l.width });
    }
  }
  return out;
}

function joinLines(lines: Line[]) {
  let s = "";
  for (const l of lines) {
    if (!s) s = l.str;
    else if (/[A-Za-zÀ-ÿ]-$/.test(s) && /^[a-zà-ÿ]/.test(l.str)) s = s.slice(0, -1) + l.str;
    else s += " " + l.str;
  }
  return s;
}

export async function pdfToDocx(pdf: PDFDocumentProxy, onProgress?: (msg: string) => void): Promise<Blob> {
  const sections = [];
  for (let i = 1; i <= pdf.numPages; i++) {
    onProgress?.(`Lendo página ${i} de ${pdf.numPages}…`);
    const page = await pdf.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    await page.getOperatorList(); // carrega as fontes (nomes p/ negrito/itálico)
    const lines = (await getTextRuns(page, vp.transform as Matrix)).filter((l) => l.str.trim());
    const W = vp.width, H = vp.height;

    if (lines.length === 0) {
      // página sem texto (scan/imagem): entra como figura
      const scale = 2;
      const c = document.createElement("canvas");
      const v2 = page.getViewport({ scale });
      c.width = v2.width;
      c.height = v2.height;
      await page.render({ canvas: c, viewport: v2 }).promise;
      const data = new Uint8Array(await (await fetch(c.toDataURL("image/jpeg", 0.85))).arrayBuffer());
      sections.push({
        properties: { page: { size: { width: W * TW, height: H * TW }, margin: { top: 0, bottom: 0, left: 0, right: 0 } } },
        children: [new Paragraph({ children: [new ImageRun({ type: "jpg", data, transformation: { width: (W * 96) / 72, height: (H * 96) / 72 - 2 } })] })],
      });
      continue;
    }

    const left = Math.max(18, Math.min(...lines.map((l) => l.x)));
    const top = Math.max(18, Math.min(...lines.map((l) => l.top)));
    const right = Math.max(18, W - Math.max(...lines.map((l) => l.x + l.width)));
    const paras = paragraphs(lines);
    let cursor = top;
    const children = paras.map((p) => {
      const first = p.lines[0];
      const mid = (p.x + p.right) / 2;
      const centered = Math.abs(mid - W / 2) < W * 0.04 && p.x > left + 20;
      const rightAligned = !centered && p.x > W / 2 && Math.abs(p.right - (W - right)) < 6;
      const before = Math.max(0, p.top - cursor);
      cursor = p.bottom;
      const lineGap = p.lines.length > 1 ? (p.lines[p.lines.length - 1].y - first.y) / (p.lines.length - 1) : first.fontSize * 1.15;
      return new Paragraph({
        alignment: centered ? AlignmentType.CENTER : rightAligned ? AlignmentType.RIGHT : AlignmentType.LEFT,
        indent: centered || rightAligned ? undefined : { left: Math.round(Math.max(0, p.x - left) * TW) },
        spacing: { before: Math.round(before * TW), after: 0, line: Math.round(Math.max(lineGap, first.fontSize) * TW), lineRule: "exact" },
        children: [
          new TextRun({
            text: joinLines(p.lines),
            bold: first.bold,
            italics: first.italic,
            size: Math.max(2, Math.round(first.fontSize * 2)),
            font: FONT[first.font],
          }),
        ],
      });
    });
    sections.push({
      properties: {
        page: {
          size: { width: Math.round(W * TW), height: Math.round(H * TW) },
          margin: { top: Math.round(top * TW) - 200 > 0 ? Math.round(top * TW) - 200 : 0, bottom: 360, left: Math.round(left * TW), right: Math.round(right * TW) },
        },
      },
      children,
    });
  }
  onProgress?.("Gerando o arquivo Word…");
  return Packer.toBlob(new Document({ creator: "D20 Paper", sections }));
}
