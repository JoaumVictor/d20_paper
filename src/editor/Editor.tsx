import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBlocker } from "react-router-dom";
import { ConfirmLeave } from "../components/ConfirmLeave";
import type { PDFDocumentProxy } from "../lib/pdfjs";
import { EditorContext, type EditorCtx, type PendingImage } from "./context";
import { useHistory } from "./useHistory";
import type { DocState, LoadedDoc, Style, Tool } from "./types";
import { PageView } from "./PageView";
import { Thumbnails } from "./Thumbnails";
import { PropertiesPanel } from "./PropertiesPanel";
import { Icons } from "./icons";
import { SignatureModal } from "./SignatureModal";
import { exportPdf } from "../lib/exportPdf";
import { moveObject } from "./objects";
import { uid } from "../lib/geometry";

const TOOLS: { id: Tool; label: string; key: string }[] = [
  { id: "select", label: "Selecionar", key: "v" },
  { id: "edittext", label: "Editar texto", key: "e" },
  { id: "text", label: "Adicionar texto", key: "t" },
  { id: "draw", label: "Desenhar", key: "p" },
  { id: "highlight", label: "Marca-texto", key: "h" },
  { id: "whiteout", label: "Corretivo", key: "w" },
  { id: "rect", label: "Retângulo", key: "r" },
  { id: "ellipse", label: "Elipse", key: "o" },
  { id: "line", label: "Linha", key: "l" },
  { id: "arrow", label: "Seta", key: "a" },
  { id: "image", label: "Imagem", key: "i" },
  { id: "signature", label: "Assinatura", key: "s" },
];

const SIGN_TOOLS: Tool[] = ["select", "signature", "text", "draw", "image"];

const DEFAULT_STYLE: Style = {
  color: "#111827",
  fill: null,
  strokeWidth: 2,
  fontSize: 14,
  font: "Helvetica",
  bold: false,
  italic: false,
  opacity: 1,
  highlight: "#fde047",
};

export function Editor({ doc, pdf, onClose, mode = "edit" }: { doc: LoadedDoc; pdf: PDFDocumentProxy; onClose: () => void; mode?: "edit" | "sign" }) {
  const tools = mode === "sign" ? TOOLS.filter((t) => SIGN_TOOLS.includes(t.id)) : TOOLS;
  const [signing, setSigning] = useState(mode === "sign");
  const h = useHistory<DocState>({ objects: [], pageOrder: doc.pages.map((p) => p.index) });
  const [tool, setToolRaw] = useState<Tool>(mode === "sign" ? "select" : doc.warning ? "text" : "edittext");
  const [style, setStyleRaw] = useState<Style>(DEFAULT_STYLE);
  const [zoom, setZoom] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingImage, setPendingImage] = useState<PendingImage | null>(null);
  const [currentPage, setCurrentPage] = useState(doc.pages[0]?.index ?? 0);
  const [saving, setSaving] = useState(false);
  const [warning, setWarning] = useState(doc.warning);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const editingRef = useRef<{ id: string; isNew: boolean } | null>(null);

  // --- alterações não salvas ------------------------------------------------------------
  // "Salvo" = estado no último download. Desfazer até ele volta a ficar limpo.
  const [savedState, setSavedState] = useState(h.state);
  const dirty = h.state !== savedState;
  const [askClose, setAskClose] = useState(false);

  // fechar/recarregar a aba: o navegador mostra o aviso padrão dele (o texto não é customizável)
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  // navegar para outra página do site (links do cabeçalho, voltar do navegador)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname);

  // zoom inicial: caber na largura
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !doc.pages.length) return;
    const maxW = Math.max(...doc.pages.map((p) => p.width));
    setZoom(Math.min(1.5, Math.max(0.4, (el.clientWidth - 80) / maxW)));
  }, [doc.pages]);

  const finishEditing = useCallback(() => {
    const cur = editingRef.current;
    if (!cur) return;
    editingRef.current = null;
    setEditingId(null);
    const o = h.get().objects.find((x) => x.id === cur.id);
    const empty = !o || (o.type === "text" && !o.text.trim());
    if (empty && cur.isNew) {
      h.cancel();
      setSelectedId(null);
      return;
    }
    if (empty) {
      h.update((s) => ({ ...s, objects: s.objects.filter((x) => x.id !== cur.id) }));
      setSelectedId(null);
    }
    h.end();
  }, [h]);

  const startEditing = useCallback(
    (id: string, isNew = false) => {
      if (editingRef.current && editingRef.current.id !== id) finishEditing();
      h.begin();
      editingRef.current = { id, isNew };
      setEditingId(id);
      setSelectedId(id);
    },
    [h, finishEditing],
  );

  const setTool = useCallback(
    (t: Tool) => {
      finishEditing();
      if (t === "image") {
        fileRef.current?.click();
        return;
      }
      if (t === "signature") {
        setSigning(true);
        return;
      }
      setPendingImage(null);
      setToolRaw(t);
      if (t !== "select") setSelectedId(null);
    },
    [finishEditing],
  );

  const setStyle = useCallback((s: Partial<Style>) => setStyleRaw((cur) => ({ ...cur, ...s })), []);

  const onPickImage = async (file: File | undefined) => {
    if (!file) return;
    const src = await imageToDataUrl(file);
    const img = new Image();
    img.src = src;
    await img.decode();
    setPendingImage({ src, w: img.naturalWidth * 0.75, h: img.naturalHeight * 0.75 });
    setToolRaw("image");
    setSelectedId(null);
  };

  // atalhos
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest("input, textarea, select, [contenteditable]")) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) h.redo();
        else h.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        h.redo();
        return;
      }
      if (mod && e.key.toLowerCase() === "d" && selectedId) {
        e.preventDefault();
        const o = h.get().objects.find((x) => x.id === selectedId);
        if (o) {
          const copy = { ...moveObject(o, 12, 12), id: uid() };
          h.commit((s) => ({ ...s, objects: [...s.objects, copy] }));
          setSelectedId(copy.id);
        }
        return;
      }
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        h.commit((s) => ({ ...s, objects: s.objects.filter((o) => o.id !== selectedId) }));
        setSelectedId(null);
        return;
      }
      if (e.key === "Escape") {
        setSelectedId(null);
        setPendingImage(null);
        setToolRaw("select");
        return;
      }
      if (selectedId && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        h.commit((s) => ({ ...s, objects: s.objects.map((o) => (o.id === selectedId ? moveObject(o, dx, dy) : o)) }));
        return;
      }
      if (!mod && !e.altKey) {
        const tl = tools.find((x) => x.key === e.key.toLowerCase());
        if (tl) setTool(tl.id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [h, selectedId, setTool, tools]);

  // página atual (para destacar a miniatura)
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      const mid = el.getBoundingClientRect().top + el.clientHeight / 3;
      let best = currentPage;
      for (const n of el.querySelectorAll<HTMLElement>("[data-page]")) {
        const r = n.getBoundingClientRect();
        if (r.top <= mid && r.bottom >= mid) best = Number(n.dataset.page);
      }
      setCurrentPage(best);
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [currentPage]);

  const jumpTo = (index: number) => {
    scrollRef.current?.querySelector(`[data-page="${index}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const download = async (): Promise<boolean> => {
    finishEditing();
    setSaving(true);
    try {
      const s = h.get();
      const bytes = await exportPdf(doc.bytes, doc.pages, s.pageOrder, s.objects);
      const blob = new Blob([bytes as BlobPart], { type: "application/pdf" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = doc.name.replace(/\.(pdf|docx?|)$/i, "") + "_editado.pdf";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      setSavedState(s);
      return true;
    } catch (err) {
      console.error(err);
      alert("Não consegui gerar o PDF: " + (err instanceof Error ? err.message : String(err)));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const ctx: EditorCtx = useMemo(
    () => ({
      pdf,
      pages: doc.pages,
      h,
      tool,
      setTool,
      style,
      zoom,
      selectedId,
      setSelectedId,
      editingId,
      startEditing,
      finishEditing,
      pendingImage,
      setPendingImage,
    }),
    [pdf, doc.pages, h, tool, setTool, style, zoom, selectedId, editingId, startEditing, finishEditing, pendingImage],
  );

  const byIndex = new Map(doc.pages.map((p) => [p.index, p]));

  return (
    <EditorContext.Provider value={ctx}>
      <div className="flex h-[calc(100vh-var(--header-h))] flex-col bg-slate-100">
        {/* barra superior */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2">
          <button onClick={() => (dirty ? setAskClose(true) : onClose())} title="Fechar arquivo" className="icon-btn">
            <Icons.close />
          </button>
          <div className="mr-2 flex max-w-[18rem] items-center gap-2 text-sm font-medium text-slate-700" title={doc.name}>
            <span className="truncate">{doc.name}</span>
            {dirty && <span title="Alterações não baixadas" className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />}
          </div>
          <div className="h-6 w-px bg-slate-200" />

          <div className="flex flex-1 items-center justify-center gap-0.5 overflow-x-auto">
            {tools.map((t) => {
              const Ic = Icons[t.id];
              const placingSignature = tool === "image" && pendingImage?.signature === true;
              const active = t.id === "signature" ? placingSignature : tool === t.id && !(t.id === "image" && placingSignature);
              return (
                <button
                  key={t.id}
                  onClick={() => setTool(t.id)}
                  title={`${t.label} (${t.key.toUpperCase()})`}
                  className={`flex shrink-0 flex-col items-center gap-0.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${active ? "bg-[var(--color-brand-soft)] text-[var(--color-brand)]" : "text-slate-600 hover:bg-slate-100"}`}
                >
                  <Ic />
                  <span className="whitespace-nowrap">{t.label}</span>
                </button>
              );
            })}
          </div>

          <div className="h-6 w-px bg-slate-200" />
          <button onClick={h.undo} disabled={!h.canUndo} title="Desfazer (Ctrl+Z)" className="icon-btn">
            <Icons.undo />
          </button>
          <button onClick={h.redo} disabled={!h.canRedo} title="Refazer (Ctrl+Y)" className="icon-btn">
            <Icons.redo />
          </button>
          <div className="h-6 w-px bg-slate-200" />
          <button onClick={() => setZoom((z) => Math.max(0.25, +(z - 0.1).toFixed(2)))} title="Diminuir zoom" className="icon-btn">
            <Icons.zoomOut />
          </button>
          <span className="w-12 text-center text-xs font-medium text-slate-600 tabular-nums">{Math.round(zoom * 100)}%</span>
          <button onClick={() => setZoom((z) => Math.min(4, +(z + 0.1).toFixed(2)))} title="Aumentar zoom" className="icon-btn">
            <Icons.zoomIn />
          </button>
          <button onClick={() => void download()} disabled={saving} className="btn-primary ml-2">
            <Icons.download width={18} height={18} />
            {saving ? "Gerando…" : "Baixar PDF"}
          </button>
        </div>

        {warning && (
          <div className="flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900">
            <span className="flex-1">{warning}</span>
            <button onClick={() => setWarning(undefined)} className="text-amber-700 hover:text-amber-950">
              <Icons.close width={16} height={16} />
            </button>
          </div>
        )}
        {pendingImage && (
          <div className="border-b border-sky-200 bg-sky-50 px-4 py-2 text-center text-sm text-sky-900">
            Clique na página onde {pendingImage.signature ? "a assinatura" : "a imagem"} deve entrar · <button className="underline" onClick={() => setTool("select")}>cancelar</button>
          </div>
        )}

        <div className="flex min-h-0 flex-1">
          <aside className="hidden w-40 shrink-0 overflow-y-auto border-r border-slate-200 bg-white md:block">
            <Thumbnails current={currentPage} onJump={jumpTo} />
          </aside>

          <div ref={scrollRef} className="min-w-0 flex-1 overflow-auto">
            <div className="flex min-w-fit flex-col items-center gap-6 px-10 py-8">
              {h.state.pageOrder.map((idx, pos) => (
                <PageView key={idx} info={byIndex.get(idx)!} number={pos + 1} />
              ))}
            </div>
          </div>

          <aside className="hidden w-72 shrink-0 overflow-y-auto border-l border-slate-200 bg-white lg:block">
            <PropertiesPanel setStyle={setStyle} />
          </aside>
        </div>
      </div>
      {signing && (
        <SignatureModal
          onCancel={() => setSigning(false)}
          onDone={(p) => {
            setSigning(false);
            setPendingImage({ ...p, signature: true });
            setToolRaw("image");
            setSelectedId(null);
          }}
        />
      )}
      {(askClose || blocker.state === "blocked") && (
        <ConfirmLeave
          saving={saving}
          onStay={() => {
            setAskClose(false);
            if (blocker.state === "blocked") blocker.reset();
          }}
          onLeave={() => {
            setAskClose(false);
            if (blocker.state === "blocked") blocker.proceed();
            else onClose();
          }}
          onSaveAndLeave={async () => {
            if (!(await download())) return;
            setAskClose(false);
            if (blocker.state === "blocked") blocker.proceed();
            else onClose();
          }}
        />
      )}
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => (onPickImage(e.target.files?.[0]), (e.target.value = ""))} />
    </EditorContext.Provider>
  );
}

/** PNG/JPEG passam direto; outros formatos (webp, gif, svg…) viram PNG. */
async function imageToDataUrl(file: File): Promise<string> {
  const raw = await new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
  if (/^data:image\/(png|jpeg)/.test(raw)) return raw;
  const img = new Image();
  img.src = raw;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth || 800;
  c.height = img.naturalHeight || 600;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
}
