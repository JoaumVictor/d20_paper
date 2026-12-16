import { useEffect, useRef, useState } from "react";
import { useEditor } from "./context";
import type { PageInfo } from "./types";
import { Icons } from "./icons";

const THUMB_W = 116;

function Thumb({ info }: { info: PageInfo }) {
  const { pdf } = useEditor();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let task: { cancel: () => void; promise: Promise<void> } | null = null;
    pdf.getPage(info.index + 1).then((page) => {
      const c = ref.current;
      if (!c) return;
      const vp = page.getViewport({ scale: (THUMB_W * 2) / info.width });
      c.width = vp.width;
      c.height = vp.height;
      task = page.render({ canvas: c, viewport: vp });
      task.promise.catch(() => {});
    });
    return () => task?.cancel();
  }, [pdf, info]);
  return <canvas ref={ref} className="block bg-white" style={{ width: THUMB_W, height: (THUMB_W * info.height) / info.width }} />;
}

export function Thumbnails({ current, onJump }: { current: number; onJump: (index: number) => void }) {
  const { pages, h } = useEditor();
  const order = h.state.pageOrder;
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState<number | null>(null);
  const byIndex = new Map(pages.map((p) => [p.index, p]));

  const move = (from: number, to: number) => {
    if (from === to) return;
    h.commit((s) => {
      const o = [...s.pageOrder];
      const [it] = o.splice(from, 1);
      o.splice(to > from ? to - 1 : to, 0, it);
      return { ...s, pageOrder: o };
    });
  };

  return (
    <div className="flex flex-col items-center gap-3 px-3 py-4">
      {order.map((idx, pos) => (
        <div
          key={idx}
          draggable
          onDragStart={() => setDragFrom(pos)}
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(pos);
          }}
          onDragLeave={() => setDragOver(null)}
          onDrop={(e) => {
            e.preventDefault();
            if (dragFrom !== null) move(dragFrom, pos);
            setDragFrom(null);
            setDragOver(null);
          }}
          onDragEnd={() => {
            setDragFrom(null);
            setDragOver(null);
          }}
          className={`group relative cursor-pointer ${dragOver === pos && dragFrom !== pos ? "before:absolute before:-top-2 before:inset-x-0 before:h-1 before:rounded before:bg-[var(--color-brand)]" : ""}`}
          onClick={() => onJump(idx)}
        >
          <div className={`overflow-hidden rounded-md border border-slate-200 ring-2 transition ${current === idx ? "ring-[var(--color-brand)]" : "ring-transparent group-hover:ring-slate-300"} ${dragFrom === pos ? "opacity-40" : ""}`}>
            <Thumb info={byIndex.get(idx)!} />
          </div>
          <div className="mt-1 text-center text-xs text-slate-500">{pos + 1}</div>
          {order.length > 1 && (
            <button
              title="Excluir página"
              onClick={(e) => {
                e.stopPropagation();
                h.commit((s) => ({ ...s, pageOrder: s.pageOrder.filter((p) => p !== idx) }));
              }}
              className="absolute top-1 right-1 hidden rounded-md bg-white/95 p-1 text-slate-600 shadow hover:text-red-600 group-hover:block"
            >
              <Icons.trash width={16} height={16} />
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
