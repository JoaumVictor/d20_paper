import type { CSSProperties } from "react";
import type { EditorObject } from "./types";
import { BASELINE, CSS_FONT, LINE_HEIGHT, measureText } from "../lib/fonts";
import { arrowHead, smoothPath } from "../lib/geometry";

export interface Bounds {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getBounds(o: EditorObject): Bounds {
  switch (o.type) {
    case "text": {
      const m = measureText(o.text || " ", o.font, o.fontSize, o.bold, o.italic);
      return { x: o.x, y: o.y, w: m.width, h: m.height };
    }
    case "line":
    case "arrow": {
      const x = Math.min(o.x1, o.x2), y = Math.min(o.y1, o.y2);
      return { x, y, w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) };
    }
    case "draw": {
      const xs = o.points.map((p) => p[0]), ys = o.points.map((p) => p[1]);
      const x = Math.min(...xs), y = Math.min(...ys);
      return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
    }
    default:
      return { x: o.x, y: o.y, w: o.w, h: o.h };
  }
}

export function moveObject<T extends EditorObject>(o: T, dx: number, dy: number): T {
  switch (o.type) {
    case "line":
    case "arrow":
      return { ...o, x1: o.x1 + dx, y1: o.y1 + dy, x2: o.x2 + dx, y2: o.y2 + dy };
    case "draw":
      return { ...o, points: o.points.map(([x, y]) => [x + dx, y + dy]) };
    default:
      return { ...o, x: (o as { x: number }).x + dx, y: (o as { y: number }).y + dy };
  }
}

export type Handle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w" | "p1" | "p2";

export function handlesFor(o: EditorObject): Handle[] {
  if (o.type === "line" || o.type === "arrow") return ["p1", "p2"];
  if (o.type === "text" || o.type === "image" || o.type === "draw") return ["nw", "ne", "se", "sw"];
  return ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
}

export function handlePos(b: Bounds, h: Handle, o: EditorObject): [number, number] {
  if (h === "p1" && "x1" in o) return [o.x1, o.y1];
  if (h === "p2" && "x2" in o) return [o.x2, o.y2];
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const x = h.includes("w") ? b.x : h.includes("e") ? b.x + b.w : cx;
  const y = h.includes("n") ? b.y : h.includes("s") ? b.y + b.h : cy;
  return [x, y];
}

/** Redimensiona a partir do estado original (orig) arrastando a alça h até (px,py). */
export function resizeObject(orig: EditorObject, ob: Bounds, h: Handle, px: number, py: number, keepRatio: boolean): EditorObject {
  if (orig.type === "line" || orig.type === "arrow") {
    return h === "p1" ? { ...orig, x1: px, y1: py } : { ...orig, x2: px, y2: py };
  }
  let x1 = ob.x, y1 = ob.y, x2 = ob.x + ob.w, y2 = ob.y + ob.h;
  if (h.includes("w")) x1 = Math.min(px, x2 - 4);
  if (h.includes("e")) x2 = Math.max(px, x1 + 4);
  if (h.includes("n")) y1 = Math.min(py, y2 - 4);
  if (h.includes("s")) y2 = Math.max(py, y1 + 4);

  const uniform = keepRatio || orig.type === "text";
  if (uniform && ob.w > 0 && ob.h > 0 && h.length === 2) {
    const s = Math.max((x2 - x1) / ob.w, (y2 - y1) / ob.h, 0.05);
    const w = ob.w * s, hh = ob.h * s;
    if (h.includes("w")) x1 = x2 - w;
    else x2 = x1 + w;
    if (h.includes("n")) y1 = y2 - hh;
    else y2 = y1 + hh;
  }
  const nb = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };

  switch (orig.type) {
    case "text":
      return { ...orig, x: nb.x, y: nb.y, fontSize: Math.max(2, orig.fontSize * (nb.h / ob.h)) };
    case "draw": {
      const sx = ob.w ? nb.w / ob.w : 1, sy = ob.h ? nb.h / ob.h : 1;
      return { ...orig, points: orig.points.map(([x, y]) => [nb.x + (x - ob.x) * sx, nb.y + (y - ob.y) * sy]) };
    }
    default:
      return { ...orig, ...nb };
  }
}

/** Ponto dentro do objeto? (para clique) */
export function hitTest(o: EditorObject, x: number, y: number, tol = 4) {
  const b = getBounds(o);
  if (o.type === "line" || o.type === "arrow") {
    const dx = o.x2 - o.x1, dy = o.y2 - o.y1;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - o.x1) * dx + (y - o.y1) * dy) / len2));
    return Math.hypot(x - (o.x1 + t * dx), y - (o.y1 + t * dy)) <= tol + o.strokeWidth / 2;
  }
  return x >= b.x - tol && x <= b.x + b.w + tol && y >= b.y - tol && y <= b.y + b.h + tol;
}

export function ObjectShape({ o, hidden, style }: { o: EditorObject; hidden?: boolean; style?: CSSProperties }) {
  const common = { opacity: hidden ? 0 : o.opacity, style };
  switch (o.type) {
    case "text": {
      const lines = o.text.split("\n");
      return (
        <text
          {...common}
          x={o.x}
          y={o.y + o.fontSize * BASELINE[o.font]}
          fill={o.color}
          fontSize={o.fontSize}
          fontFamily={CSS_FONT[o.font]}
          fontWeight={o.bold ? 700 : 400}
          fontStyle={o.italic ? "italic" : "normal"}
          style={{ whiteSpace: "pre", ...style }}
        >
          {lines.map((l, i) => (
            <tspan key={i} x={o.x} dy={i === 0 ? 0 : o.fontSize * LINE_HEIGHT}>
              {l || " "}
            </tspan>
          ))}
        </text>
      );
    }
    case "rect":
      return <rect {...common} x={o.x} y={o.y} width={o.w} height={o.h} fill={o.fill ?? "none"} stroke={o.stroke ?? "none"} strokeWidth={o.strokeWidth} />;
    case "ellipse":
      return (
        <ellipse {...common} cx={o.x + o.w / 2} cy={o.y + o.h / 2} rx={o.w / 2} ry={o.h / 2} fill={o.fill ?? "none"} stroke={o.stroke ?? "none"} strokeWidth={o.strokeWidth} />
      );
    case "whiteout":
      return <rect {...common} opacity={hidden ? 0 : 1} x={o.x} y={o.y} width={o.w} height={o.h} fill={o.color} />;
    case "highlight":
      return <rect {...common} x={o.x} y={o.y} width={o.w} height={o.h} fill={o.color} style={{ mixBlendMode: "multiply", ...style }} />;
    case "line":
    case "arrow": {
      if (o.type === "line")
        return <line {...common} x1={o.x1} y1={o.y1} x2={o.x2} y2={o.y2} stroke={o.stroke} strokeWidth={o.strokeWidth} strokeLinecap="round" />;
      const h = arrowHead(o.x1, o.y1, o.x2, o.y2, o.strokeWidth);
      return (
        <g {...common}>
          <line x1={o.x1} y1={o.y1} x2={h.base[0]} y2={h.base[1]} stroke={o.stroke} strokeWidth={o.strokeWidth} strokeLinecap="round" />
          <polygon points={[h.tip, h.a, h.b].map((p) => p.join(",")).join(" ")} fill={o.stroke} />
        </g>
      );
    }
    case "draw":
      return <path {...common} d={smoothPath(o.points)} fill="none" stroke={o.stroke} strokeWidth={o.strokeWidth} strokeLinecap="round" strokeLinejoin="round" />;
    case "image":
      return <image {...common} href={o.src} x={o.x} y={o.y} width={o.w} height={o.h} preserveAspectRatio="none" />;
  }
}
