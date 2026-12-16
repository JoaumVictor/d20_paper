import { useEffect, useRef, useState } from "react";
import type { PendingImage } from "./context";

const STORE = "d20-paper:signatures";
const INKS = ["#111827", "#1e3a8a", "#2563eb"];
const FONTS = ["'Segoe Script', cursive", "'Brush Script MT', cursive", "'Lucida Handwriting', cursive", "'Ink Free', cursive", "'Segoe Print', cursive"];

type Tab = "draw" | "type" | "upload";

function saved(): string[] {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "[]");
  } catch {
    return [];
  }
}

/** Recorta a área usada (pixels não transparentes) com uma pequena folga. */
function trim(src: HTMLCanvasElement): HTMLCanvasElement | null {
  const ctx = src.getContext("2d")!;
  const { width: w, height: h } = src;
  const d = ctx.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3] > 10) {
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
      }
  if (x1 < 0) return null;
  const pad = 6;
  x0 = Math.max(0, x0 - pad);
  y0 = Math.max(0, y0 - pad);
  x1 = Math.min(w - 1, x1 + pad);
  y1 = Math.min(h - 1, y1 + pad);
  const out = document.createElement("canvas");
  out.width = x1 - x0 + 1;
  out.height = y1 - y0 + 1;
  out.getContext("2d")!.drawImage(src, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

async function toPending(src: string): Promise<PendingImage> {
  const img = new Image();
  img.src = src;
  await img.decode();
  // assinatura entra com ~170pt de largura (no máximo 70pt de altura)
  let w = 170, h = (170 * img.naturalHeight) / img.naturalWidth;
  if (h > 70) {
    w = (w * 70) / h;
    h = 70;
  }
  return { src, w, h };
}

export function SignatureModal({ onDone, onCancel }: { onDone: (p: PendingImage) => void; onCancel: () => void }) {
  const [tab, setTab] = useState<Tab>("draw");
  const [ink, setInk] = useState(INKS[0]);
  const [name, setName] = useState("");
  const [font, setFont] = useState(FONTS[0]);
  const [upload, setUpload] = useState<HTMLImageElement | null>(null);
  const [removeBg, setRemoveBg] = useState(true);
  const [list, setList] = useState(saved);
  const [empty, setEmpty] = useState(true);
  const pad = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  // canvas de desenho com DPR
  useEffect(() => {
    const c = pad.current;
    if (!c || tab !== "draw") return;
    const dpr = 2;
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    const ctx = c.getContext("2d")!;
    ctx.scale(dpr, dpr);
    ctx.lineCap = ctx.lineJoin = "round";
    setEmpty(true);
  }, [tab]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };

  const finish = async (canvas: HTMLCanvasElement | null) => {
    const t = canvas && trim(canvas);
    if (!t) return;
    const src = t.toDataURL("image/png");
    const next = [src, ...list.filter((s) => s !== src)].slice(0, 4);
    try {
      localStorage.setItem(STORE, JSON.stringify(next));
    } catch {
      /* cota cheia: segue sem salvar */
    }
    onDone(await toPending(src));
  };

  const fromText = () => {
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    const size = 96;
    ctx.font = `${size}px ${font}`;
    c.width = Math.ceil(ctx.measureText(name).width + size);
    c.height = size * 2;
    ctx.font = `${size}px ${font}`;
    ctx.fillStyle = ink;
    ctx.textBaseline = "middle";
    ctx.fillText(name, size / 2, size);
    return c;
  };

  const fromUpload = () => {
    if (!upload) return null;
    const c = document.createElement("canvas");
    const k = Math.min(1, 1200 / upload.naturalWidth);
    c.width = upload.naturalWidth * k;
    c.height = upload.naturalHeight * k;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(upload, 0, 0, c.width, c.height);
    if (removeBg) {
      const img = ctx.getImageData(0, 0, c.width, c.height);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        // fundo claro some; tons intermediários ficam semitransparentes (bordas suaves)
        if (lum > 225) d[i + 3] = 0;
        else if (lum > 160) d[i + 3] = Math.round(d[i + 3] * ((225 - lum) / 65));
      }
      ctx.putImageData(img, 0, 0);
    }
    return c;
  };

  const ready = tab === "draw" ? !empty : tab === "type" ? !!name.trim() : !!upload;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-[2px]" onPointerDown={onCancel}>
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl" onPointerDown={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-bold">Criar assinatura</h2>
          <button onClick={onCancel} className="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        {list.length > 0 && (
          <div className="border-b border-slate-100 px-6 py-3">
            <div className="mb-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">Usadas recentemente</div>
            <div className="flex gap-2 overflow-x-auto">
              {list.map((s) => (
                <div key={s} className="group relative shrink-0">
                  <button onClick={async () => onDone(await toPending(s))} className="grid h-14 w-36 place-items-center rounded-lg border border-slate-200 bg-white p-1.5 hover:border-[var(--color-brand)]">
                    <img src={s} alt="assinatura" className="max-h-full max-w-full" />
                  </button>
                  <button
                    title="Esquecer"
                    onClick={() => {
                      const next = list.filter((x) => x !== s);
                      setList(next);
                      localStorage.setItem(STORE, JSON.stringify(next));
                    }}
                    className="absolute -top-1.5 -right-1.5 hidden h-5 w-5 place-items-center rounded-full bg-white text-[10px] text-slate-500 shadow ring-1 ring-slate-200 group-hover:grid"
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="px-6 pt-4">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-sm font-semibold">
            {(
              [
                ["draw", "Desenhar"],
                ["type", "Digitar"],
                ["upload", "Imagem"],
              ] as const
            ).map(([t, l]) => (
              <button key={t} onClick={() => setTab(t)} className={`flex-1 rounded-md py-1.5 ${tab === t ? "bg-white shadow-sm" : "text-slate-500"}`}>
                {l}
              </button>
            ))}
          </div>
        </div>

        <div className="px-6 py-4">
          {tab !== "upload" && (
            <div className="mb-3 flex items-center gap-2 text-sm text-slate-500">
              Cor:
              {INKS.map((c) => (
                <button key={c} onClick={() => setInk(c)} className={`h-6 w-6 rounded-full ${ink === c ? "ring-2 ring-[var(--color-brand)] ring-offset-2" : ""}`} style={{ background: c }} />
              ))}
            </div>
          )}

          {tab === "draw" && (
            <div className="relative">
              <canvas
                ref={pad}
                className="h-52 w-full touch-none rounded-xl border-2 border-dashed border-slate-200 bg-slate-50"
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  last.current = point(e);
                }}
                onPointerMove={(e) => {
                  if (!last.current) return;
                  const ctx = e.currentTarget.getContext("2d")!;
                  const p = point(e);
                  ctx.strokeStyle = ink;
                  ctx.lineWidth = 2.6;
                  ctx.beginPath();
                  ctx.moveTo(...last.current);
                  ctx.lineTo(...p);
                  ctx.stroke();
                  last.current = p;
                  setEmpty(false);
                }}
                onPointerUp={() => (last.current = null)}
              />
              {empty && <span className="pointer-events-none absolute inset-0 grid place-items-center text-slate-400">Assine aqui com o mouse ou o dedo</span>}
              <div className="pointer-events-none absolute inset-x-8 bottom-10 border-b border-slate-300" />
              {!empty && (
                <button
                  onClick={() => {
                    const c = pad.current!;
                    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
                    setEmpty(true);
                  }}
                  className="absolute top-2 right-2 rounded-md bg-white px-2 py-1 text-xs font-semibold text-slate-600 shadow ring-1 ring-slate-200"
                >
                  Limpar
                </button>
              )}
            </div>
          )}

          {tab === "type" && (
            <>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Seu nome" className="input mb-3 w-full text-base" autoFocus />
              <div className="grid grid-cols-2 gap-2">
                {FONTS.map((f) => (
                  <button
                    key={f}
                    onClick={() => setFont(f)}
                    className={`h-16 truncate rounded-lg border px-3 text-2xl ${font === f ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)]" : "border-slate-200 hover:bg-slate-50"}`}
                    style={{ fontFamily: f, color: ink }}
                  >
                    {name || "Seu nome"}
                  </button>
                ))}
              </div>
            </>
          )}

          {tab === "upload" && (
            <>
              <label className="grid h-44 cursor-pointer place-items-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-3 text-slate-500 hover:border-[var(--color-brand)]">
                {upload ? <img src={upload.src} alt="" className="max-h-36 max-w-full" /> : "Escolher foto da assinatura (papel branco)"}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const img = new Image();
                    img.src = URL.createObjectURL(f);
                    await img.decode();
                    setUpload(img);
                  }}
                />
              </label>
              <label className="mt-3 flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={removeBg} onChange={(e) => setRemoveBg(e.target.checked)} className="h-4 w-4 accent-[var(--color-brand)]" />
                Remover fundo branco
              </label>
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 px-6 py-4">
          <button onClick={onCancel} className="rounded-lg px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            Cancelar
          </button>
          <button disabled={!ready} onClick={() => void finish(tab === "draw" ? pad.current : tab === "type" ? fromText() : fromUpload())} className="btn-primary">
            Usar assinatura
          </button>
        </div>
      </div>
    </div>
  );
}
