import { useEffect, useRef, useState, type ReactNode } from "react";
import { loadPdf } from "../lib/pdfjs";

export const PDF_ACCEPT = ".pdf,application/pdf";
export const IMG_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,image/bmp,.jpg,.jpeg,.png,.webp,.gif,.bmp";
export const WORD_ACCEPT = ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function FileCard({ thumb, name, meta, onRemove, badge }: { thumb: ReactNode; name: string; meta?: string; onRemove?: () => void; badge?: ReactNode }) {
  return (
    <div className="group relative flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:shadow-md">
      {badge}
      <div className="grid h-[170px] w-full place-items-center">{thumb}</div>
      <div className="mt-2 w-full truncate text-center text-xs font-semibold text-slate-700" title={name}>
        {name}
      </div>
      {meta && <div className="text-[11px] text-slate-400">{meta}</div>}
      {onRemove && (
        <button
          onClick={onRemove}
          title="Remover"
          className="absolute -top-2 -right-2 hidden h-7 w-7 place-items-center rounded-full bg-white text-slate-500 shadow ring-1 ring-slate-200 group-hover:grid hover:text-red-600"
        >
          ✕
        </button>
      )}
    </div>
  );
}

export function DocIcon({ label, color }: { label: string; color: string }) {
  return (
    <svg viewBox="0 0 48 60" width={72} height={90}>
      <path d="M4 2h28l12 12v44H4z" fill="#fff" stroke="#cbd5e1" strokeWidth={2} />
      <path d="M32 2v12h12" fill="none" stroke="#cbd5e1" strokeWidth={2} />
      <rect x="0" y="34" width="36" height="16" rx="3" fill={color} />
      <text x="18" y="46" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff" fontFamily="Arial">
        {label}
      </text>
    </svg>
  );
}

export function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 py-1">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--color-brand)]" />
      <span className="text-sm text-slate-700">{children}</span>
    </label>
  );
}

export function NumberField({ label, value, onChange, min, max, step = 1, suffix }: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  return (
    <label className="flex items-center justify-between gap-3 py-1">
      <span className="text-sm text-slate-700">{label}</span>
      <span className="flex items-center gap-1.5">
        <input
          type="number"
          value={value}
          min={min}
          max={max}
          step={step}
          onChange={(e) => {
            const v = Number(e.target.value);
            if (!Number.isNaN(v)) onChange(v);
          }}
          className="input w-20 text-right"
        />
        {suffix && <span className="text-xs text-slate-400">{suffix}</span>}
      </span>
    </label>
  );
}

export function Slider({ label, value, onChange, min, max, step = 1, format }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number; format?: (v: number) => string }) {
  return (
    <label className="block py-1">
      <span className="flex justify-between text-sm text-slate-700">
        {label} <span className="text-slate-400 tabular-nums">{format ? format(value) : value}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-1 w-full accent-[var(--color-brand)]" />
    </label>
  );
}

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const presets = ["#111827", "#6b7280", "#ef4444", "#ff5a36", "#0ea5e9", "#22c55e"];
  return (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-sm text-slate-700">{label}</span>
      <div className="flex items-center gap-1">
        {presets.map((c) => (
          <button key={c} onClick={() => onChange(c)} className={`h-6 w-6 rounded-full border border-black/10 ${value === c ? "ring-2 ring-[var(--color-brand)] ring-offset-1" : ""}`} style={{ background: c }} />
        ))}
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0" />
      </div>
    </div>
  );
}

/** Renderiza a 1ª página de um PDF (bytes) — usado como prévia ao vivo. */
export function PdfPreview({ bytes, maxWidth = 560 }: { bytes: Uint8Array | null; maxWidth?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    if (!bytes) return;
    let alive = true;
    setBusy(true);
    (async () => {
      const pdf = await loadPdf(bytes);
      const page = await pdf.getPage(1);
      const base = page.getViewport({ scale: 1 });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const vp = page.getViewport({ scale: (Math.min(maxWidth, base.width * 1.2) / base.width) * dpr });
      const c = ref.current;
      if (!alive || !c) return;
      const off = document.createElement("canvas");
      off.width = vp.width;
      off.height = vp.height;
      await page.render({ canvas: off, viewport: vp }).promise;
      if (!alive) return;
      c.width = off.width;
      c.height = off.height;
      c.style.width = `${off.width / dpr}px`;
      c.getContext("2d")!.drawImage(off, 0, 0);
      setBusy(false);
      void pdf.loadingTask.destroy();
    })().catch(console.error);
    return () => {
      alive = false;
    };
  }, [bytes, maxWidth]);
  return (
    <div className="relative mx-auto w-fit">
      <canvas ref={ref} className="block bg-white shadow-[0_4px_24px_rgba(15,23,42,0.18)]" />
      {busy && <div className="absolute inset-0 grid min-h-60 min-w-44 place-items-center bg-white/60 text-sm text-slate-500">Gerando prévia…</div>}
    </div>
  );
}

/** Valor com atraso (prévias que regeneram o PDF). */
export function useDebounced<T>(value: T, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

export const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
