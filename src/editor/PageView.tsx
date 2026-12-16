import { useEffect, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { useEditor } from "./context";
import type { EditorObject, PageInfo, TextObj } from "./types";
import { type Bounds, type Handle, ObjectShape, getBounds, handlePos, handlesFor, hitTest, moveObject, resizeObject } from "./objects";
import { BASELINE, CSS_FONT, LINE_HEIGHT, measureText } from "../lib/fonts";
import { clamp, uid } from "../lib/geometry";
import { type TextRun, getTextRuns, sampleColors } from "../lib/textItems";

type Drag =
  | { kind: "move"; id: string; sx: number; sy: number; orig: EditorObject }
  | { kind: "resize"; id: string; handle: Handle; orig: EditorObject; ob: Bounds }
  | { kind: "create"; id: string; sx: number; sy: number }
  | { kind: "draw"; id: string };

const CURSOR: Record<string, string> = {
  select: "default",
  edittext: "text",
  text: "text",
  draw: "crosshair",
  highlight: "crosshair",
  whiteout: "crosshair",
  rect: "crosshair",
  ellipse: "crosshair",
  line: "crosshair",
  arrow: "crosshair",
  image: "copy",
  signature: "copy",
};

export function PageView({ info, number }: { info: PageInfo; number: number }) {
  const ed = useEditor();
  const { h, zoom, tool, style, pdf } = ed;
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const renderScale = useRef(1);
  const drag = useRef<Drag | null>(null);
  const [visible, setVisible] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [runs, setRuns] = useState<TextRun[] | null>(null);

  const objects = useMemo(() => h.state.objects.filter((o) => o.page === info.index), [h.state.objects, info.index]);
  const W = info.width, H = info.height;

  // --- renderização lazy da página -------------------------------------------------
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "600px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    const t = setTimeout(async () => {
      const page = await pdf.getPage(info.index + 1);
      if (cancelled) return;
      const scale = zoom * Math.min(window.devicePixelRatio || 1, 2);
      const vp = page.getViewport({ scale });
      const off = document.createElement("canvas");
      off.width = Math.ceil(vp.width);
      off.height = Math.ceil(vp.height);
      task = page.render({ canvas: off, viewport: vp });
      try {
        await task.promise;
      } catch {
        return;
      }
      const c = canvasRef.current;
      if (cancelled || !c) return;
      c.width = off.width;
      c.height = off.height;
      c.getContext("2d")!.drawImage(off, 0, 0);
      renderScale.current = scale;
      setRendered(true);
    }, 60);
    return () => {
      cancelled = true;
      clearTimeout(t);
      task?.cancel();
    };
  }, [visible, zoom, pdf, info.index]);

  // texto original da página (para "Editar texto")
  useEffect(() => {
    if (tool !== "edittext" || !visible || !rendered || runs) return;
    let alive = true;
    pdf.getPage(info.index + 1).then((p) => getTextRuns(p, info.transform)).then((r) => alive && setRuns(r));
    return () => {
      alive = false;
    };
  }, [tool, visible, rendered, runs, pdf, info]);

  const whiteouts = objects.filter((o) => o.type === "whiteout");
  const openRuns = (runs ?? []).filter((r) => {
    const cx = r.x + r.width / 2, cy = (r.top + r.bottom) / 2;
    return !whiteouts.some((w) => "w" in w && cx >= w.x && cx <= w.x + w.w && cy >= w.y && cy <= w.y + w.h);
  });

  // --- helpers ----------------------------------------------------------------------
  const toPage = (e: { clientX: number; clientY: number }) => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / zoom, y: (e.clientY - r.top) / zoom };
  };
  const setObj = (id: string, fn: (o: EditorObject) => EditorObject) =>
    h.update((s) => ({ ...s, objects: s.objects.map((o) => (o.id === id ? fn(o) : o)) }));
  const addObj = (o: EditorObject) => h.update((s) => ({ ...s, objects: [...s.objects, o] }));
  const topHit = (x: number, y: number) => {
    for (let i = objects.length - 1; i >= 0; i--) if (hitTest(objects[i], x, y, 4 / zoom)) return objects[i];
    return null;
  };

  const newText = (x: number, y: number, text: string, over: Partial<TextObj> = {}): TextObj => ({
    id: uid(),
    page: info.index,
    type: "text",
    x,
    y,
    text,
    fontSize: style.fontSize,
    font: style.font,
    bold: style.bold,
    italic: style.italic,
    color: style.color,
    opacity: 1,
    ...over,
  });

  const editRun = (r: TextRun) => {
    const pad = Math.max(1, r.fontSize * 0.08);
    const box = { x: r.x - pad, y: r.top - pad, w: r.width + pad * 2, h: r.bottom - r.top + pad * 2 };
    const colors = canvasRef.current ? sampleColors(canvasRef.current, box, renderScale.current) : { text: "#000000", background: "#ffffff" };
    const t = newText(r.x, r.y - r.fontSize * BASELINE[r.font], r.str, {
      fontSize: Math.round(r.fontSize * 10) / 10,
      font: r.font,
      bold: r.bold,
      italic: r.italic,
      color: colors.text,
    });
    h.begin();
    addObj({ id: uid(), page: info.index, type: "whiteout", ...box, color: colors.background, opacity: 1 });
    addObj(t);
    ed.startEditing(t.id);
  };

  // --- ponteiro ---------------------------------------------------------------------
  const onPointerDown = (e: RPointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const p = toPage(e);
    const target = e.target as SVGElement;

    if (ed.editingId) {
      ed.finishEditing();
      if (tool !== "text" || target.dataset.handle) return;
    }

    const handle = target.dataset.handle as Handle | undefined;
    const sel = objects.find((o) => o.id === ed.selectedId);
    if (handle && sel) {
      h.begin();
      drag.current = { kind: "resize", id: sel.id, handle, orig: sel, ob: getBounds(sel) };
      svgRef.current!.setPointerCapture(e.pointerId);
      return;
    }

    const startCreate = (o: EditorObject, kind: "create" | "draw" = "create") => {
      h.begin();
      addObj(o);
      drag.current = kind === "draw" ? { kind, id: o.id } : { kind, id: o.id, sx: p.x, sy: p.y };
      svgRef.current!.setPointerCapture(e.pointerId);
    };
    const base = { id: uid(), page: info.index, opacity: style.opacity };
    const px = clamp(p.x, 0, W), py = clamp(p.y, 0, H);

    switch (tool) {
      case "select": {
        const hit = topHit(p.x, p.y);
        ed.setSelectedId(hit?.id ?? null);
        if (!hit) return;
        if (e.detail >= 2 && hit.type === "text") {
          ed.startEditing(hit.id);
          return;
        }
        h.begin();
        drag.current = { kind: "move", id: hit.id, sx: p.x, sy: p.y, orig: hit };
        svgRef.current!.setPointerCapture(e.pointerId);
        return;
      }
      case "edittext": {
        const ri = target.dataset.run;
        if (ri !== undefined) {
          e.preventDefault();
          editRun(openRuns[Number(ri)]);
          return;
        }
        const hit = topHit(p.x, p.y);
        if (hit?.type === "text") ed.startEditing(hit.id);
        else ed.setSelectedId(null);
        return;
      }
      case "text": {
        e.preventDefault();
        const hit = topHit(p.x, p.y);
        if (hit?.type === "text") {
          ed.startEditing(hit.id);
          return;
        }
        const t = newText(px, Math.max(0, py - style.fontSize * 0.6), "");
        h.begin();
        addObj(t);
        ed.startEditing(t.id, true);
        return;
      }
      case "draw":
        return startCreate({ ...base, type: "draw", points: [[px, py]], stroke: style.color, strokeWidth: style.strokeWidth }, "draw");
      case "rect":
      case "ellipse":
        return startCreate({ ...base, type: tool, x: px, y: py, w: 0, h: 0, stroke: style.color, fill: style.fill, strokeWidth: style.strokeWidth });
      case "highlight":
        return startCreate({ ...base, type: "highlight", x: px, y: py, w: 0, h: 0, color: style.highlight, opacity: 0.45 });
      case "whiteout":
        return startCreate({ ...base, type: "whiteout", x: px, y: py, w: 0, h: 0, color: "#ffffff", opacity: 1 });
      case "line":
      case "arrow":
        return startCreate({ ...base, type: tool, x1: px, y1: py, x2: px, y2: py, stroke: style.color, strokeWidth: style.strokeWidth });
      case "image": {
        const img = ed.pendingImage;
        if (!img) return;
        const scale = Math.min(1, (W * 0.5) / img.w, (H * 0.5) / img.h);
        const w = img.w * scale, hh = img.h * scale;
        const o: EditorObject = { ...base, opacity: 1, type: "image", src: img.src, w, h: hh, x: clamp(p.x - w / 2, 0, W - w), y: clamp(p.y - hh / 2, 0, H - hh) };
        h.commit((s) => ({ ...s, objects: [...s.objects, o] }));
        ed.setPendingImage(null);
        ed.setTool("select");
        ed.setSelectedId(o.id);
        return;
      }
    }
  };

  const onPointerMove = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    const p = toPage(e);
    if (!d) {
      if (tool === "select" && svgRef.current) svgRef.current.style.cursor = topHit(p.x, p.y) ? "move" : "default";
      return;
    }
    const px = clamp(p.x, 0, W), py = clamp(p.y, 0, H);
    switch (d.kind) {
      case "move":
        setObj(d.id, () => moveObject(d.orig, p.x - d.sx, p.y - d.sy));
        break;
      case "resize":
        setObj(d.id, () => resizeObject(d.orig, d.ob, d.handle, p.x, p.y, e.shiftKey || d.orig.type === "image"));
        break;
      case "create":
        setObj(d.id, (o) => {
          if (o.type === "line" || o.type === "arrow") {
            let x2 = px, y2 = py;
            if (e.shiftKey) {
              const ang = Math.round(Math.atan2(y2 - o.y1, x2 - o.x1) / (Math.PI / 4)) * (Math.PI / 4);
              const len = Math.hypot(x2 - o.x1, y2 - o.y1);
              x2 = o.x1 + len * Math.cos(ang);
              y2 = o.y1 + len * Math.sin(ang);
            }
            return { ...o, x2, y2 };
          }
          let w = px - d.sx, hh = py - d.sy;
          if (e.shiftKey) {
            const m = Math.max(Math.abs(w), Math.abs(hh));
            w = Math.sign(w || 1) * m;
            hh = Math.sign(hh || 1) * m;
          }
          return { ...o, x: Math.min(d.sx, d.sx + w), y: Math.min(d.sy, d.sy + hh), w: Math.abs(w), h: Math.abs(hh) } as EditorObject;
        });
        break;
      case "draw":
        setObj(d.id, (o) => {
          if (o.type !== "draw") return o;
          const last = o.points[o.points.length - 1];
          if (Math.hypot(last[0] - px, last[1] - py) < 1.2 / zoom) return o;
          return { ...o, points: [...o.points, [px, py]] };
        });
        break;
    }
  };

  const onPointerUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.kind === "create") {
      const o = h.get().objects.find((x) => x.id === d.id);
      const b = o ? getBounds(o) : { w: 0, h: 0 };
      if (Math.hypot(b.w, b.h) < 3) return h.cancel();
      h.end();
      ed.setSelectedId(d.id);
      return;
    }
    h.end();
  };

  // --- edição de texto inline -----------------------------------------------------------
  const editing = objects.find((o): o is TextObj => o.id === ed.editingId && o.type === "text");
  const taRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (!editing) return;
    const ta = taRef.current;
    if (!ta) return;
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(ta.value.length, ta.value.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id]);

  const selected = objects.find((o) => o.id === ed.selectedId && o.id !== ed.editingId);
  const hs = 8 / zoom;

  return (
    <div className="flex flex-col items-center gap-2" data-page={info.index}>
      <div
        ref={wrapRef}
        className="relative bg-white shadow-[0_2px_12px_rgba(15,23,42,0.18)]"
        style={{ width: W * zoom, height: H * zoom }}
      >
        <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
        {!rendered && <div className="absolute inset-0 animate-pulse bg-slate-100" />}
        <svg
          ref={svgRef}
          className="absolute inset-0 touch-none select-none"
          width={W * zoom}
          height={H * zoom}
          viewBox={`0 0 ${W} ${H}`}
          style={{ cursor: tool === "image" && !ed.pendingImage ? "default" : CURSOR[tool] }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <g style={{ pointerEvents: "none" }}>
            {objects.map((o) => (
              <ObjectShape key={o.id} o={o} hidden={o.id === ed.editingId} />
            ))}
          </g>

          {tool === "edittext" &&
            openRuns.map((r, i) => (
              <rect
                key={i}
                data-run={i}
                x={r.x - 1}
                y={r.top - 1}
                width={r.width + 2}
                height={r.bottom - r.top + 2}
                className="run-box"
                rx={1.5}
              />
            ))}

          {selected && <Selection o={selected} hs={hs} zoom={zoom} />}
        </svg>

        {editing && (
          <InlineTextEditor
            o={editing}
            zoom={zoom}
            taRef={taRef}
            onChange={(text) => setObj(editing.id, (o) => ({ ...o, text }) as EditorObject)}
            onDone={ed.finishEditing}
          />
        )}
        {tool === "edittext" && rendered && runs && runs.length === 0 && (
          <div className="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit rounded-full bg-slate-900/80 px-3 py-1 text-xs text-white">
            Nenhum texto editável nesta página (pode ser imagem/scan)
          </div>
        )}
      </div>
      <span className="text-xs font-medium text-slate-500">{number}</span>
    </div>
  );
}

function Selection({ o, hs, zoom }: { o: EditorObject; hs: number; zoom: number }) {
  const b = getBounds(o);
  const pad = 3 / zoom;
  const isLine = o.type === "line" || o.type === "arrow";
  return (
    <g>
      {!isLine && (
        <rect
          x={b.x - pad}
          y={b.y - pad}
          width={b.w + pad * 2}
          height={b.h + pad * 2}
          fill="none"
          stroke="var(--color-brand)"
          strokeWidth={1.5 / zoom}
          strokeDasharray={`${4 / zoom} ${3 / zoom}`}
          pointerEvents="none"
        />
      )}
      {handlesFor(o).map((hd) => {
        let [x, y] = handlePos(b, hd, o);
        if (!isLine) {
          x += hd.includes("w") ? -pad : hd.includes("e") ? pad : 0;
          y += hd.includes("n") ? -pad : hd.includes("s") ? pad : 0;
        }
        return (
          <rect
            key={hd}
            data-handle={hd}
            x={x - hs / 2}
            y={y - hs / 2}
            width={hs}
            height={hs}
            rx={isLine ? hs / 2 : 1.5 / zoom}
            fill="#fff"
            stroke="var(--color-brand)"
            strokeWidth={1.5 / zoom}
            style={{ cursor: handleCursor(hd), pointerEvents: "all" }}
          />
        );
      })}
    </g>
  );
}

function handleCursor(h: Handle) {
  if (h === "p1" || h === "p2") return "grab";
  if (h === "n" || h === "s") return "ns-resize";
  if (h === "e" || h === "w") return "ew-resize";
  return h === "nw" || h === "se" ? "nwse-resize" : "nesw-resize";
}

function InlineTextEditor({
  o,
  zoom,
  taRef,
  onChange,
  onDone,
}: {
  o: TextObj;
  zoom: number;
  taRef: React.RefObject<HTMLTextAreaElement | null>;
  onChange: (t: string) => void;
  onDone: () => void;
}) {
  const m = measureText(o.text || " ", o.font, o.fontSize, o.bold, o.italic);
  return (
    <textarea
      ref={taRef}
      value={o.text}
      spellCheck={false}
      placeholder="Digite aqui"
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) onDone();
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onBlur={onDone}
      className="absolute resize-none overflow-hidden border-0 bg-transparent p-0 outline-2 outline-offset-2 outline-dashed outline-[var(--color-brand)] placeholder:text-slate-400"
      style={{
        left: o.x * zoom,
        top: o.y * zoom,
        width: Math.max(m.width + o.fontSize * 2, o.text ? 0 : o.fontSize * 6) * zoom,
        height: m.height * zoom,
        fontFamily: CSS_FONT[o.font],
        fontSize: o.fontSize * zoom,
        fontWeight: o.bold ? 700 : 400,
        fontStyle: o.italic ? "italic" : "normal",
        lineHeight: LINE_HEIGHT,
        color: o.color,
        opacity: o.opacity,
        whiteSpace: "pre",
      }}
    />
  );
}
