import { useRef, useState } from "react";

export function Dropzone({ accept, onFile, label, hint }: { accept: string; onFile: (f: File) => void; label: string; hint: string }) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
      className={`flex w-full max-w-xl flex-col items-center gap-4 rounded-2xl border-2 border-dashed p-10 transition ${over ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)]" : "border-transparent"}`}
    >
      <button
        onClick={() => input.current?.click()}
        className="rounded-xl bg-[var(--color-brand)] px-10 py-5 text-xl font-bold text-white shadow-lg shadow-orange-500/20 transition hover:-translate-y-0.5 hover:bg-[var(--color-brand-dark)]"
      >
        {label}
      </button>
      <p className="text-sm text-slate-500">{hint}</p>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
    </div>
  );
}
