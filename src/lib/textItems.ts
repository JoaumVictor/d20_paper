import { pdfjs, type PDFPageProxy } from "./pdfjs";
import { guessFont } from "./fonts";
import type { FontFamily } from "../editor/types";

/** Um trecho de texto do PDF original, já em coordenadas de tela (escala 1). */
export interface TextRun {
  str: string;
  x: number;
  /** baseline */
  y: number;
  width: number;
  top: number;
  bottom: number;
  fontSize: number;
  font: FontFamily;
  bold: boolean;
  italic: boolean;
}

interface RawItem {
  str: string;
  transform: number[];
  width: number;
  fontName: string;
  hasEOL?: boolean;
}

/**
 * Extrai o texto da página e junta pedaços que estão na mesma linha
 * (PDFs costumam quebrar uma frase em vários "items").
 */
export async function getTextRuns(page: PDFPageProxy, transform: number[]): Promise<TextRun[]> {
  const content = await page.getTextContent();
  const styles = content.styles as Record<string, { fontFamily?: string; ascent?: number; descent?: number; vertical?: boolean }>;

  const runs: (TextRun & { fontName: string })[] = [];
  for (const it of content.items as RawItem[]) {
    if (!("str" in it) || !it.str.trim()) continue;
    const st = styles[it.fontName] ?? {};
    if (st.vertical) continue;
    const tx = pdfjs.Util.transform(transform, it.transform) as number[];
    // só texto horizontal (na orientação da tela)
    if (Math.abs(tx[1]) > 0.01 || Math.abs(tx[2]) > 0.01 || tx[0] <= 0) continue;
    const fontSize = Math.hypot(tx[2], tx[3]);
    if (fontSize < 1) continue;
    const scaleX = Math.hypot(transform[0], transform[1]) || 1;
    const asc = st.ascent && st.ascent > 0 ? st.ascent : 0.8;
    const desc = st.descent && st.descent < 0 ? -st.descent : 0.2;

    // pdf.js v6: o objeto da fonte expõe bold/italic/black e nomes de fallback (não mais .name)
    let realName = "";
    let flags = { bold: false, italic: false };
    try {
      if (page.commonObjs.has(it.fontName)) {
        const f = page.commonObjs.get(it.fontName) as {
          name?: string;
          bold?: boolean;
          black?: boolean;
          italic?: boolean;
          fallbackName?: string;
          loadedName?: string;
          cssFontInfo?: { fontFamily?: string } | null;
          systemFontInfo?: { css?: string; baseFontName?: string } | null;
        };
        realName = [f.name, f.fallbackName, f.cssFontInfo?.fontFamily, f.systemFontInfo?.baseFontName, f.systemFontInfo?.css].filter(Boolean).join(" ");
        flags = { bold: !!(f.bold || f.black), italic: !!f.italic };
      }
    } catch {
      /* fonte ainda não carregada */
    }
    const guess = guessFont(realName, st.fontFamily);
    const g = { ...guess, bold: guess.bold || flags.bold, italic: guess.italic || flags.italic };
    runs.push({
      str: it.str,
      x: tx[4],
      y: tx[5],
      width: it.width * scaleX,
      top: tx[5] - fontSize * asc,
      bottom: tx[5] + fontSize * desc,
      fontSize,
      ...g,
      fontName: it.fontName,
    });
  }

  // agrupa por linha
  runs.sort((a, b) => a.y - b.y || a.x - b.x);
  const merged: TextRun[] = [];
  for (const r of runs) {
    const prev = merged[merged.length - 1] as (TextRun & { fontName?: string }) | undefined;
    const sameLine = prev && Math.abs(prev.y - r.y) < Math.max(1, r.fontSize * 0.2) && Math.abs(prev.fontSize - r.fontSize) < 1;
    const gap = prev ? r.x - (prev.x + prev.width) : Infinity;
    if (prev && sameLine && gap > -r.fontSize * 0.3 && gap < r.fontSize * 1.2) {
      const needsSpace = gap > r.fontSize * 0.15 && !prev.str.endsWith(" ") && !r.str.startsWith(" ");
      prev.str += (needsSpace ? " " : "") + r.str;
      prev.width = r.x + r.width - prev.x;
      prev.top = Math.min(prev.top, r.top);
      prev.bottom = Math.max(prev.bottom, r.bottom);
      prev.bold ||= r.bold;
    } else {
      merged.push({ ...r });
    }
  }
  return merged.map((r) => ({ ...r, str: r.str.replace(/\s+$/, "") }));
}

/**
 * Lê a cor do texto e do fundo direto dos pixels renderizados:
 * fundo = pixel mais comum na borda; texto = pixel mais distante do fundo.
 */
export function sampleColors(canvas: HTMLCanvasElement, box: { x: number; y: number; w: number; h: number }, scale: number) {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const fallback = { text: "#000000", background: "#ffffff" };
  if (!ctx) return fallback;
  const x = Math.max(0, Math.floor(box.x * scale));
  const y = Math.max(0, Math.floor(box.y * scale));
  const w = Math.min(canvas.width - x, Math.ceil(box.w * scale));
  const h = Math.min(canvas.height - y, Math.ceil(box.h * scale));
  if (w <= 0 || h <= 0) return fallback;
  const data = ctx.getImageData(x, y, w, h).data;
  const hex = (i: number) => "#" + [data[i], data[i + 1], data[i + 2]].map((v) => v.toString(16).padStart(2, "0")).join("");

  const counts = new Map<string, number>();
  const edge = (px: number, py: number) => {
    const k = hex((py * w + px) * 4);
    counts.set(k, (counts.get(k) ?? 0) + 1);
  };
  for (let px = 0; px < w; px++) {
    edge(px, 0);
    edge(px, h - 1);
  }
  for (let py = 0; py < h; py++) {
    edge(0, py);
    edge(w - 1, py);
  }
  const background = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "#ffffff";
  const bg = parseInt(background.slice(1), 16);
  const br = (bg >> 16) & 255, bgG = (bg >> 8) & 255, bb = bg & 255;
  let best = -1, text = fallback.text;
  for (let i = 0; i < data.length; i += 4) {
    const d = Math.abs(data[i] - br) + Math.abs(data[i + 1] - bgG) + Math.abs(data[i + 2] - bb);
    if (d > best) {
      best = d;
      text = hex(i);
    }
  }
  return { text: best > 60 ? text : fallback.text, background };
}
