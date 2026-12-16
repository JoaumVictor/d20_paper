import { BlendMode, LineCapStyle, PDFDocument, PDFFont, PDFPage, StandardFonts, degrees, rgb } from "pdf-lib";
import type { EditorObject, FontFamily, PageInfo, TextObj } from "../editor/types";
import { BASELINE, LINE_HEIGHT } from "./fonts";
import { type Matrix, apply, arrowHead, ellipsePath, hexToRgb01, invert, rectPath, smoothPath } from "./geometry";

const color = (hex: string) => rgb(...hexToRgb01(hex));

const FONT_KEYS: Record<FontFamily, [StandardFonts, StandardFonts, StandardFonts, StandardFonts]> = {
  // regular, bold, italic, bold+italic
  Helvetica: [StandardFonts.Helvetica, StandardFonts.HelveticaBold, StandardFonts.HelveticaOblique, StandardFonts.HelveticaBoldOblique],
  Times: [StandardFonts.TimesRoman, StandardFonts.TimesRomanBold, StandardFonts.TimesRomanItalic, StandardFonts.TimesRomanBoldItalic],
  Courier: [StandardFonts.Courier, StandardFonts.CourierBold, StandardFonts.CourierOblique, StandardFonts.CourierBoldOblique],
};

/** Troca caracteres que a fonte padrão (WinAnsi) não consegue codificar. */
function sanitize(font: PDFFont, text: string) {
  const supported = new Set(font.getCharacterSet());
  let out = "";
  for (const ch of text.replace(/\t/g, "    ")) {
    out += supported.has(ch.codePointAt(0)!) ? ch : "?";
  }
  return out;
}

async function dataUrlBytes(src: string) {
  return new Uint8Array(await (await fetch(src)).arrayBuffer());
}

export async function exportPdf(srcBytes: Uint8Array, pages: PageInfo[], pageOrder: number[], objects: EditorObject[]) {
  const src = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, pageOrder);

  const fontCache = new Map<string, PDFFont>();
  const getFont = async (t: TextObj) => {
    const key = FONT_KEYS[t.font][(t.bold ? 1 : 0) + (t.italic ? 2 : 0)];
    if (!fontCache.has(key)) fontCache.set(key, await out.embedFont(key));
    return fontCache.get(key)!;
  };
  const imageCache = new Map<string, Awaited<ReturnType<typeof out.embedPng>>>();

  const byIndex = new Map(pages.map((p) => [p.index, p]));

  for (let i = 0; i < pageOrder.length; i++) {
    const page = out.addPage(copied[i]);
    const info = byIndex.get(pageOrder[i])!;
    const toPdf = invert(info.transform);
    const objs = objects.filter((o) => o.page === info.index);
    for (const o of objs) await drawObject(page, o, toPdf, getFont, imageCache, out);
  }
  return out.save();
}

async function drawObject(
  page: PDFPage,
  o: EditorObject,
  m: Matrix,
  getFont: (t: TextObj) => Promise<PDFFont>,
  imageCache: Map<string, Awaited<ReturnType<PDFDocument["embedPng"]>>>,
  doc: PDFDocument,
) {
  // ponto da tela -> espaço do drawSvgPath (que faz y = -y): (pdfX, -pdfY)
  const svg = (p: [number, number]): [number, number] => {
    const [x, y] = apply(m, p[0], p[1]);
    return [x, -y];
  };
  // rotação do eixo x da tela no espaço do PDF (páginas com /Rotate)
  const [ox, oy] = apply(m, 0, 0);
  const [ux, uy] = apply(m, 1, 0);
  const angle = (Math.atan2(uy - oy, ux - ox) * 180) / Math.PI;

  const path = (d: string, opts: Parameters<PDFPage["drawSvgPath"]>[1]) => page.drawSvgPath(d, { x: 0, y: 0, ...opts });

  switch (o.type) {
    case "text": {
      const font = await getFont(o);
      const lines = o.text.split("\n");
      lines.forEach((line, i) => {
        if (!line) return;
        const [x, y] = apply(m, o.x, o.y + o.fontSize * BASELINE[o.font] + i * o.fontSize * LINE_HEIGHT);
        page.drawText(sanitize(font, line), { x, y, size: o.fontSize, font, color: color(o.color), opacity: o.opacity, rotate: degrees(angle) });
      });
      break;
    }
    case "rect":
    case "ellipse": {
      const d = o.type === "rect" ? rectPath(o.x, o.y, o.w, o.h, svg) : ellipsePath(o.x, o.y, o.w, o.h, svg);
      path(d, {
        color: o.fill ? color(o.fill) : undefined,
        opacity: o.opacity,
        borderColor: o.stroke ? color(o.stroke) : undefined,
        borderWidth: o.stroke ? o.strokeWidth : 0,
        borderOpacity: o.opacity,
      });
      break;
    }
    case "whiteout":
      path(rectPath(o.x, o.y, o.w, o.h, svg), { color: color(o.color), opacity: 1, borderWidth: 0 });
      break;
    case "highlight":
      path(rectPath(o.x, o.y, o.w, o.h, svg), { color: color(o.color), opacity: o.opacity, borderWidth: 0, blendMode: BlendMode.Multiply });
      break;
    case "line":
    case "arrow": {
      let end: [number, number] = [o.x2, o.y2];
      if (o.type === "arrow") {
        const h = arrowHead(o.x1, o.y1, o.x2, o.y2, o.strokeWidth);
        end = h.base;
        const P = (p: [number, number]) => svg(p).join(" ");
        path(`M ${P(h.tip)} L ${P(h.a)} L ${P(h.b)} Z`, { color: color(o.stroke), opacity: o.opacity, borderWidth: 0 });
      }
      path(`M ${svg([o.x1, o.y1]).join(" ")} L ${svg(end).join(" ")}`, {
        borderColor: color(o.stroke),
        borderWidth: o.strokeWidth,
        borderOpacity: o.opacity,
        borderLineCap: LineCapStyle.Round,
      });
      break;
    }
    case "draw":
      path(smoothPath(o.points, svg), {
        borderColor: color(o.stroke),
        borderWidth: o.strokeWidth,
        borderOpacity: o.opacity,
        borderLineCap: LineCapStyle.Round,
      });
      break;
    case "image": {
      let img = imageCache.get(o.src);
      if (!img) {
        const bytes = await dataUrlBytes(o.src);
        img = o.src.startsWith("data:image/png") ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
        imageCache.set(o.src, img);
      }
      // drawImage gira em torno do canto inferior esquerdo
      const [x, y] = apply(m, o.x, o.y + o.h);
      page.drawImage(img, { x, y, width: o.w, height: o.h, opacity: o.opacity, rotate: degrees(angle) });
      break;
    }
  }
}
