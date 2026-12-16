import type { Matrix } from "../lib/geometry";

export type FontFamily = "Helvetica" | "Times" | "Courier";

/** Coordenadas em pontos PDF, origem no canto superior esquerdo da página como ela aparece. */
interface Base {
  id: string;
  /** índice da página no PDF original (estável mesmo reordenando/excluindo) */
  page: number;
  opacity: number;
}

export interface TextObj extends Base {
  type: "text";
  x: number;
  y: number;
  text: string;
  fontSize: number;
  font: FontFamily;
  bold: boolean;
  italic: boolean;
  color: string;
}

export interface BoxObj extends Base {
  type: "rect" | "ellipse";
  x: number;
  y: number;
  w: number;
  h: number;
  stroke: string | null;
  fill: string | null;
  strokeWidth: number;
}

export interface MarkObj extends Base {
  type: "highlight" | "whiteout";
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

export interface LineObj extends Base {
  type: "line" | "arrow";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  strokeWidth: number;
}

export interface DrawObj extends Base {
  type: "draw";
  points: [number, number][];
  stroke: string;
  strokeWidth: number;
}

export interface ImageObj extends Base {
  type: "image";
  x: number;
  y: number;
  w: number;
  h: number;
  src: string; // data URL (png/jpeg)
}

export type EditorObject = TextObj | BoxObj | MarkObj | LineObj | DrawObj | ImageObj;

export type Tool =
  | "select"
  | "edittext"
  | "text"
  | "draw"
  | "highlight"
  | "whiteout"
  | "rect"
  | "ellipse"
  | "line"
  | "arrow"
  | "image"
  | "signature";

export interface PageInfo {
  /** índice no PDF original */
  index: number;
  width: number;
  height: number;
  /** viewport.transform do pdf.js em escala 1 (PDF -> tela) */
  transform: Matrix;
}

export interface DocState {
  objects: EditorObject[];
  /** ordem das páginas no documento final (índices originais) */
  pageOrder: number[];
}

export interface Style {
  color: string;
  fill: string | null;
  strokeWidth: number;
  fontSize: number;
  font: FontFamily;
  bold: boolean;
  italic: boolean;
  opacity: number;
  highlight: string;
}

export interface LoadedDoc {
  name: string;
  bytes: Uint8Array;
  pages: PageInfo[];
  warning?: string;
}
