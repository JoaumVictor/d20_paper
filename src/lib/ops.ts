import { PDFDocument, PDFFont, PDFPage, StandardFonts, degrees, rgb } from "pdf-lib";
import { FONT_KEYS, sanitize } from "./exportPdf";
import { hexToRgb01 } from "./geometry";
import type { FontFamily } from "../editor/types";

// ---------------------------------------------------------------------------------------
// Montar um PDF a partir de páginas de vários arquivos (juntar / organizar / girar / dividir)
// ---------------------------------------------------------------------------------------

export type PageRef =
  | { kind: "page"; src: string; index: number; rotate: number }
  | { kind: "blank"; width: number; height: number };

export async function buildPdf(items: PageRef[], sources: Map<string, Uint8Array>): Promise<Uint8Array> {
  const out = await PDFDocument.create();
  const loaded = new Map<string, PDFDocument>();
  // copia por arquivo de origem numa chamada só (recursos compartilhados não duplicam)
  const copied = new Map<string, PDFPage[]>();
  const bySrc = new Map<string, number[]>();
  items.forEach((it) => it.kind === "page" && bySrc.set(it.src, [...(bySrc.get(it.src) ?? []), it.index]));
  for (const [src, indices] of bySrc) {
    let doc = loaded.get(src);
    if (!doc) loaded.set(src, (doc = await PDFDocument.load(sources.get(src)!)));
    copied.set(src, await out.copyPages(doc, indices));
  }
  const cursor = new Map<string, number>();
  for (const it of items) {
    if (it.kind === "blank") {
      out.addPage([it.width, it.height]);
      continue;
    }
    const i = cursor.get(it.src) ?? 0;
    cursor.set(it.src, i + 1);
    const page = out.addPage(copied.get(it.src)![i]);
    if (it.rotate) page.setRotation(degrees((((page.getRotation().angle + it.rotate) % 360) + 360) % 360));
  }
  return out.save({ useObjectStreams: true });
}

// ---------------------------------------------------------------------------------------
// Geometria "visual": o PDF pode ter /Rotate; posições são pensadas na página como aparece
// ---------------------------------------------------------------------------------------

export function visualFrame(page: PDFPage) {
  const r = (((page.getRotation().angle % 360) + 360) % 360) as 0 | 90 | 180 | 270;
  const box = page.getMediaBox();
  const { x: x0, y: y0, width: W, height: H } = box;
  const sideways = r === 90 || r === 270;
  const toPdf = (vx: number, vy: number): [number, number] => {
    switch (r) {
      case 90:
        return [x0 + vy, y0 + vx];
      case 180:
        return [x0 + W - vx, y0 + vy];
      case 270:
        return [x0 + W - vy, y0 + H - vx];
      default:
        return [x0 + vx, y0 + H - vy];
    }
  };
  return { width: sideways ? H : W, height: sideways ? W : H, toPdf, angle: r };
}

/** Desenha algo de tamanho (w,h) centrado no ponto visual (cx,cy), girado θ° (anti-horário, visual). */
function placeCentered(page: PDFPage, cx: number, cy: number, w: number, h: number, theta: number) {
  const f = visualFrame(page);
  const [px, py] = f.toPdf(cx, cy);
  const a = ((f.angle + theta) * Math.PI) / 180;
  const ox = px + Math.cos(a) * (-w / 2) - Math.sin(a) * (-h / 2);
  const oy = py + Math.sin(a) * (-w / 2) + Math.cos(a) * (-h / 2);
  return { x: ox, y: oy, rotate: degrees(f.angle + theta) };
}

const rotatedBox = (w: number, h: number, theta: number) => {
  const a = (theta * Math.PI) / 180;
  return { w: Math.abs(w * Math.cos(a)) + Math.abs(h * Math.sin(a)), h: Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)) };
};

export type Position = "tl" | "tc" | "tr" | "ml" | "mc" | "mr" | "bl" | "bc" | "br";

function anchor(pos: Position, pageW: number, pageH: number, bw: number, bh: number, margin: number) {
  const col = pos[1] === "l" ? 0 : pos[1] === "c" ? 1 : 2;
  const row = pos[0] === "t" ? 0 : pos[0] === "m" ? 1 : 2;
  const cx = col === 0 ? margin + bw / 2 : col === 1 ? pageW / 2 : pageW - margin - bw / 2;
  const cy = row === 0 ? margin + bh / 2 : row === 1 ? pageH / 2 : pageH - margin - bh / 2;
  return [cx, cy] as const;
}

async function fontFor(doc: PDFDocument, cache: Map<string, PDFFont>, font: FontFamily, bold: boolean, italic = false) {
  const key = FONT_KEYS[font][(bold ? 1 : 0) + (italic ? 2 : 0)];
  if (!cache.has(key)) cache.set(key, await doc.embedFont(key));
  return cache.get(key)!;
}

/** Quais páginas (0-based) entram, a partir de "todas" ou de intervalos 1-based. */
export function pickPages(total: number, ranges: [number, number][] | null) {
  if (!ranges) return [...Array(total).keys()];
  const set = new Set<number>();
  for (const [a, b] of ranges) for (let i = a; i <= b; i++) set.add(i - 1);
  return [...set].sort((x, y) => x - y);
}

// ---------------------------------------------------------------------------------------
// Marca d'água
// ---------------------------------------------------------------------------------------

export interface WatermarkOpts {
  kind: "text" | "image";
  text: string;
  font: FontFamily;
  bold: boolean;
  fontSize: number;
  color: string;
  image: { bytes: Uint8Array; png: boolean; w: number; h: number } | null;
  /** largura da imagem como fração da largura da página */
  imageScale: number;
  opacity: number;
  rotation: number;
  position: Position | "tile";
  pages: [number, number][] | null;
}

export async function watermark(bytes: Uint8Array, o: WatermarkOpts, onlyFirstPage = false) {
  const doc = await PDFDocument.load(bytes);
  if (onlyFirstPage) doc.getPages().slice(1).forEach(() => doc.removePage(1));
  const fonts = new Map<string, PDFFont>();
  const font = await fontFor(doc, fonts, o.font, o.bold);
  const img = o.kind === "image" && o.image ? await (o.image.png ? doc.embedPng(o.image.bytes) : doc.embedJpg(o.image.bytes)) : null;
  const text = sanitize(font, o.text || " ");
  const color = rgb(...hexToRgb01(o.color));

  for (const i of pickPages(doc.getPageCount(), onlyFirstPage ? null : o.pages)) {
    const page = doc.getPage(i);
    const f = visualFrame(page);
    let w: number, h: number;
    if (img && o.image) {
      w = f.width * o.imageScale;
      h = (w * o.image.h) / o.image.w;
    } else {
      w = font.widthOfTextAtSize(text, o.fontSize);
      h = font.heightAtSize(o.fontSize, { descender: false });
    }
    const bb = rotatedBox(w, h, o.rotation);
    const centers: (readonly [number, number])[] = [];
    if (o.position === "tile") {
      const sx = bb.w + Math.max(60, bb.w * 0.5), sy = bb.h + Math.max(80, bb.h * 1.2);
      for (let y = sy / 2, row = 0; y < f.height + sy; y += sy, row++)
        for (let x = (row % 2 ? sx / 2 : 0) + sx / 4; x < f.width + sx; x += sx) centers.push([x, y]);
    } else centers.push(anchor(o.position, f.width, f.height, bb.w, bb.h, 36));

    for (const [cx, cy] of centers) {
      const at = placeCentered(page, cx, cy, w, h, o.rotation);
      if (img) page.drawImage(img, { ...at, width: w, height: h, opacity: o.opacity });
      else page.drawText(text, { ...at, size: o.fontSize, font, color, opacity: o.opacity });
    }
  }
  return doc.save({ useObjectStreams: true });
}

// ---------------------------------------------------------------------------------------
// Numerar páginas
// ---------------------------------------------------------------------------------------

export interface NumberOpts {
  position: "tl" | "tc" | "tr" | "bl" | "bc" | "br";
  margin: number;
  start: number;
  format: string; // {n} e {total}
  fromPage: number; // 1-based
  toPage: number; // 1-based, inclusivo
  fontSize: number;
  font: FontFamily;
  bold: boolean;
  color: string;
}

export async function numberPages(bytes: Uint8Array, o: NumberOpts, onlyFirstPage = false) {
  const doc = await PDFDocument.load(bytes);
  const total = doc.getPageCount();
  const from = Math.max(1, Math.min(o.fromPage, total));
  const to = Math.max(from, Math.min(o.toPage, total));
  const lastNumber = o.start + (to - from);
  const font = await fontFor(doc, new Map(), o.font, o.bold);
  const color = rgb(...hexToRgb01(o.color));
  const targets = onlyFirstPage ? [from - 1] : pickPages(total, [[from, to]]);
  for (const i of targets) {
    const page = doc.getPage(i);
    const f = visualFrame(page);
    const label = sanitize(font, o.format.replace(/\{n\}/g, String(o.start + (i - (from - 1)))).replace(/\{total\}/g, String(lastNumber)));
    const w = font.widthOfTextAtSize(label, o.fontSize);
    const h = font.heightAtSize(o.fontSize, { descender: false });
    const [cx, cy] = anchor(o.position, f.width, f.height, w, h, o.margin);
    page.drawText(label, { ...placeCentered(page, cx, cy, w, h, 0), size: o.fontSize, font, color });
  }
  if (onlyFirstPage) {
    const keep = targets[0];
    for (let i = total - 1; i >= 0; i--) if (i !== keep) doc.removePage(i);
  }
  return doc.save({ useObjectStreams: true });
}

// ---------------------------------------------------------------------------------------
// Imagens -> PDF
// ---------------------------------------------------------------------------------------

export interface ImageInput {
  bytes: Uint8Array;
  png: boolean;
  width: number;
  height: number;
}

export interface ImagesToPdfOpts {
  size: "fit" | "a4" | "letter";
  orientation: "auto" | "portrait" | "landscape";
  margin: number;
}

const SIZES = { a4: [595.28, 841.89], letter: [612, 792] } as const;

export async function imagesToPdf(images: ImageInput[], o: ImagesToPdfOpts) {
  const doc = await PDFDocument.create();
  for (const im of images) {
    const img = im.png ? await doc.embedPng(im.bytes) : await doc.embedJpg(im.bytes);
    // px -> pt (96 dpi)
    const iw = im.width * 0.75, ih = im.height * 0.75;
    let pw: number, ph: number;
    if (o.size === "fit") {
      pw = iw + o.margin * 2;
      ph = ih + o.margin * 2;
    } else {
      [pw, ph] = SIZES[o.size];
      const land = o.orientation === "landscape" || (o.orientation === "auto" && iw > ih);
      if (land) [pw, ph] = [ph, pw];
    }
    const page = doc.addPage([pw, ph]);
    const k = Math.min((pw - o.margin * 2) / iw, (ph - o.margin * 2) / ih, o.size === "fit" ? 1 : Infinity);
    const w = iw * k, h = ih * k;
    page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h });
  }
  return doc.save({ useObjectStreams: true });
}

export { StandardFonts };
