import { createContext, useContext } from "react";
import type { PDFDocumentProxy } from "../lib/pdfjs";
import type { History } from "./useHistory";
import type { DocState, PageInfo, Style, Tool } from "./types";

export interface PendingImage {
  src: string;
  w: number;
  h: number;
  signature?: boolean;
}

export interface EditorCtx {
  pdf: PDFDocumentProxy;
  pages: PageInfo[];
  h: History<DocState>;
  tool: Tool;
  setTool: (t: Tool) => void;
  style: Style;
  zoom: number;
  selectedId: string | null;
  setSelectedId: (id: string | null) => void;
  editingId: string | null;
  startEditing: (id: string, isNew?: boolean) => void;
  finishEditing: () => void;
  pendingImage: PendingImage | null;
  setPendingImage: (p: PendingImage | null) => void;
}

export const EditorContext = createContext<EditorCtx | null>(null);

export function useEditor() {
  const c = useContext(EditorContext);
  if (!c) throw new Error("useEditor fora do Editor");
  return c;
}
