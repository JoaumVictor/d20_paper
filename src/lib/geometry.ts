export type Matrix = [number, number, number, number, number, number];

export function invert(m: Matrix): Matrix {
  const [a, b, c, d, e, f] = m;
  const det = a * d - b * c;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

export function apply(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

export function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

export function uid() {
  return Math.random().toString(36).slice(2, 10);
}

export function hexToRgb01(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function rgbToHex(r: number, g: number, b: number) {
  return "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
}

/** Caminho suave (quadráticas pelos pontos médios) para o desenho livre. */
export function smoothPath(points: [number, number][], map: (p: [number, number]) => [number, number] = (p) => p) {
  if (points.length === 0) return "";
  const p = points.map(map);
  if (p.length === 1) return `M ${p[0][0]} ${p[0][1]} L ${p[0][0] + 0.01} ${p[0][1]}`;
  let d = `M ${p[0][0]} ${p[0][1]}`;
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2;
    const my = (p[i][1] + p[i + 1][1]) / 2;
    d += ` Q ${p[i][0]} ${p[i][1]} ${mx} ${my}`;
  }
  const last = p[p.length - 1];
  d += ` L ${last[0]} ${last[1]}`;
  return d;
}

/** Elipse como 4 béziers cúbicas (sobrevive a transformações afins). */
export function ellipsePath(x: number, y: number, w: number, h: number, map: (p: [number, number]) => [number, number] = (p) => p) {
  const k = 0.5522847498;
  const cx = x + w / 2, cy = y + h / 2, rx = w / 2, ry = h / 2;
  const P = (px: number, py: number) => map([px, py]).join(" ");
  return [
    `M ${P(cx + rx, cy)}`,
    `C ${P(cx + rx, cy + k * ry)} ${P(cx + k * rx, cy + ry)} ${P(cx, cy + ry)}`,
    `C ${P(cx - k * rx, cy + ry)} ${P(cx - rx, cy + k * ry)} ${P(cx - rx, cy)}`,
    `C ${P(cx - rx, cy - k * ry)} ${P(cx - k * rx, cy - ry)} ${P(cx, cy - ry)}`,
    `C ${P(cx + k * rx, cy - ry)} ${P(cx + rx, cy - k * ry)} ${P(cx + rx, cy)}`,
    "Z",
  ].join(" ");
}

export function rectPath(x: number, y: number, w: number, h: number, map: (p: [number, number]) => [number, number] = (p) => p) {
  const P = (px: number, py: number) => map([px, py]).join(" ");
  return `M ${P(x, y)} L ${P(x + w, y)} L ${P(x + w, y + h)} L ${P(x, y + h)} Z`;
}

/** Ponta de seta (triângulo) na extremidade (x2,y2). */
export function arrowHead(x1: number, y1: number, x2: number, y2: number, strokeWidth: number) {
  const len = Math.max(10, strokeWidth * 4);
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const spread = Math.PI / 7;
  const a: [number, number] = [x2 - len * Math.cos(ang - spread), y2 - len * Math.sin(ang - spread)];
  const b: [number, number] = [x2 - len * Math.cos(ang + spread), y2 - len * Math.sin(ang + spread)];
  return { tip: [x2, y2] as [number, number], a, b, base: [x2 - len * 0.8 * Math.cos(ang), y2 - len * 0.8 * Math.sin(ang)] as [number, number] };
}
