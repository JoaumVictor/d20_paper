import { useRef, useState } from "react";

export function Dropzone({
  accept,
  onFiles,
  onFile,
  multiple,
  label,
  hint,
}: {
  accept: string;
  onFiles?: (f: File[]) => void;
  onFile?: (f: File) => void;
  multiple?: boolean;
  label: string;
  hint: string;
}) {
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const emit = (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (!files.length) return;
    if (onFiles) onFiles(multiple ? files : files.slice(0, 1));
    else onFile?.(files[0]);
  };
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
        emit(e.dataTransfer.files);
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
        multiple={multiple}
        hidden
        onChange={(e) => {
          emit(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}
