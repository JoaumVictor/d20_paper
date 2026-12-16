import type { FontFamily } from "../editor/types";

export const LINE_HEIGHT = 1.2;

/** CSS equivalente (métricas compatíveis) de cada fonte padrão do PDF. */
export const CSS_FONT: Record<FontFamily, string> = {
  Helvetica: "Arial, Helvetica, sans-serif",
  Times: "'Times New Roman', Times, serif",
  Courier: "'Courier New', Courier, monospace",
};

/**
 * Distância do topo da caixa de texto até a baseline da 1ª linha, em "em".
 * Calibrado para bater com um <textarea> com line-height 1.2, assim o texto
 * não "pula" entre edição e visualização — e o PDF usa o mesmo valor.
 */
export const BASELINE: Record<FontFamily, number> = {
  Helvetica: 0.946,
  Times: 0.938,
  Courier: 0.867,
};

export function cssFont(font: FontFamily, size: number, bold: boolean, italic: boolean) {
  return `${italic ? "italic " : ""}${bold ? "bold " : ""}${size}px ${CSS_FONT[font]}`;
}

let ctx: CanvasRenderingContext2D | null = null;
export function measureText(text: string, font: FontFamily, size: number, bold: boolean, italic: boolean) {
  ctx ??= document.createElement("canvas").getContext("2d")!;
  ctx.font = cssFont(font, size, bold, italic);
  const lines = text.split("\n");
  let w = 0;
  for (const l of lines) w = Math.max(w, ctx.measureText(l).width);
  return { width: Math.max(w, size * 0.3), height: lines.length * size * LINE_HEIGHT, lines };
}

/** Palpite de família/estilo a partir do nome da fonte embutida no PDF. */
export function guessFont(name: string, cssFamily = "") {
  const n = `${name} ${cssFamily}`.toLowerCase();
  let font: FontFamily = "Helvetica";
  if (/courier|mono|consol|menlo/.test(n)) font = "Courier";
  else if (/times|georgia|garamond|cambria|book ?antiqua|palatino|minion/.test(n)) font = "Times";
  else if (/serif/.test(n) && !/sans/.test(n)) font = "Times";
  return {
    font,
    bold: /bold|black|heavy|semibold|demi/.test(n),
    italic: /italic|oblique/.test(n),
  };
}
