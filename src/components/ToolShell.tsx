import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Dropzone } from "./Dropzone";
import { TOOLS } from "../lib/tools";
import { bundle, downloadBlob, type OutputFile } from "../lib/download";
import { formatBytes } from "../lib/pdfio";

export interface RunResult {
  files: OutputFile[];
  zipName: string;
  /** frase extra na tela de resultado (ex.: "reduzido 63%") */
  note?: string;
}

interface Props {
  slug: string;
  accept: string;
  multiple?: boolean;
  dropLabel?: string;
  dropHint?: string;
  hasFiles: boolean;
  onFiles: (files: File[]) => Promise<void> | void;
  main: ReactNode;
  sidebar: ReactNode;
  actionLabel: string;
  /** string = motivo pra não poder rodar ainda */
  blocked?: string | false;
  run: () => Promise<RunResult>;
  onReset: () => void;
  canAddMore?: boolean;
}

type Stage = { kind: "edit" } | { kind: "running"; msg: string } | { kind: "done"; blob: Blob; name: string; note?: string; count: number };

export function ToolShell(p: Props) {
  const tool = TOOLS.find((t) => t.slug === p.slug)!;
  const [stage, setStage] = useState<Stage>({ kind: "edit" });
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);
  const addRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.title = `${tool.title} — D20 Paper`;
    return () => {
      document.title = "D20 Paper — ferramentas de PDF";
    };
  }, [tool.title]);

  const addFiles = async (files: File[]) => {
    if (!files.length) return;
    setError(null);
    setLoading(files.length > 1 ? `Lendo ${files.length} arquivos…` : "Lendo arquivo…");
    try {
      await p.onFiles(p.multiple ? files : files.slice(0, 1));
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(null);
    }
  };

  const run = async () => {
    setError(null);
    setStage({ kind: "running", msg: "Processando…" });
    try {
      const r = await p.run();
      if (!r.files.length) throw new Error("Nada para gerar.");
      const { blob, name } = await bundle(r.files, r.zipName);
      setStage({ kind: "done", blob, name, note: r.note, count: r.files.length });
      downloadBlob(blob, name);
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : String(err));
      setStage({ kind: "edit" });
    }
  };

  const reset = () => {
    setStage({ kind: "edit" });
    setError(null);
    p.onReset();
  };

  // --- tela inicial -------------------------------------------------------------------
  if (!p.hasFiles) {
    return (
      <main className="flex min-h-[calc(100vh-var(--header-h))] flex-col items-center bg-slate-50 px-6 pt-16 pb-20">
        <ToolIcon color={tool.color} path={tool.icon} big />
        <h1 className="mt-5 text-center text-4xl font-extrabold tracking-tight">{tool.title}</h1>
        <p className="mt-3 max-w-xl text-center text-lg text-slate-600">{tool.description}</p>
        <div className="mt-10 flex w-full justify-center">
          {loading ? (
            <Spinner msg={loading} />
          ) : (
            <Dropzone
              accept={p.accept}
              multiple={p.multiple}
              onFiles={addFiles}
              label={p.dropLabel ?? (p.multiple ? "Selecionar arquivos" : "Selecionar arquivo")}
              hint={p.dropHint ?? "ou arraste e solte aqui"}
            />
          )}
        </div>
        {error && <ErrorBox msg={error} />}
      </main>
    );
  }

  // --- resultado --------------------------------------------------------------------------
  if (stage.kind === "done") {
    return (
      <main className="flex min-h-[calc(100vh-var(--header-h))] flex-col items-center bg-slate-50 px-6 pt-20 pb-20 text-center">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-emerald-100 text-emerald-600">
          <svg viewBox="0 0 24 24" width={34} height={34} fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12.5l4.5 4.5L19 7.5" />
          </svg>
        </div>
        <h1 className="mt-5 text-3xl font-extrabold tracking-tight">Pronto!</h1>
        <p className="mt-2 text-slate-600">
          {stage.count > 1 ? `${stage.count} arquivos em um .zip` : stage.name} · {formatBytes(stage.blob.size)}
        </p>
        {stage.note && <p className="mt-1 font-semibold text-emerald-700">{stage.note}</p>}
        <button onClick={() => downloadBlob(stage.blob, stage.name)} className="btn-primary mt-8 px-10 py-4 text-lg">
          <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 4v11M7 10l5 5 5-5M4 20h16" />
          </svg>
          Baixar {stage.name.endsWith(".zip") ? "ZIP" : "arquivo"}
        </button>
        <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm font-semibold">
          <button onClick={() => setStage({ kind: "edit" })} className="rounded-lg border border-slate-200 bg-white px-4 py-2 hover:bg-slate-50">
            ← Voltar e ajustar
          </button>
          <button onClick={reset} className="rounded-lg border border-slate-200 bg-white px-4 py-2 hover:bg-slate-50">
            Começar de novo
          </button>
          <Link to="/" className="rounded-lg border border-slate-200 bg-white px-4 py-2 hover:bg-slate-50">
            Outras ferramentas
          </Link>
        </div>
      </main>
    );
  }

  // --- área de trabalho -----------------------------------------------------------------
  const running = stage.kind === "running";
  return (
    <div className="flex h-[calc(100vh-var(--header-h))] bg-slate-100">
      <div
        className={`relative min-w-0 flex-1 overflow-auto ${over ? "outline-4 -outline-offset-8 outline-dashed outline-[var(--color-brand)]" : ""}`}
        onDragOver={(e) => {
          if (!p.canAddMore || !e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          if (!p.canAddMore || !e.dataTransfer.files.length) return;
          e.preventDefault();
          setOver(false);
          void addFiles([...e.dataTransfer.files]);
        }}
      >
        <div className="flex items-center gap-3 px-8 pt-6">
          <h1 className="text-xl font-bold">{tool.title}</h1>
          <div className="flex-1" />
          {p.canAddMore && (
            <button onClick={() => addRef.current?.click()} className="flex items-center gap-1.5 rounded-full bg-[var(--color-brand)] px-4 py-2 text-sm font-semibold text-white shadow hover:bg-[var(--color-brand-dark)]">
              <span className="text-lg leading-none">+</span> Adicionar arquivos
            </button>
          )}
          <button onClick={reset} className="rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50">
            Limpar
          </button>
          <input
            ref={addRef}
            type="file"
            hidden
            multiple={p.multiple}
            accept={p.accept}
            onChange={(e) => {
              void addFiles([...(e.target.files ?? [])]);
              e.target.value = "";
            }}
          />
        </div>
        {loading && <div className="mx-8 mt-3 rounded-lg bg-white px-4 py-2 text-sm text-slate-600 shadow-sm">{loading}</div>}
        <div className="px-8 py-6">{p.main}</div>
      </div>
      <aside className="flex w-80 shrink-0 flex-col border-l border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-lg font-bold">{tool.title}</h2>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 text-sm">{p.sidebar}</div>
        <div className="border-t border-slate-100 p-5">
          {error && <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {p.blocked && !running && <p className="mb-3 text-center text-xs text-slate-500">{p.blocked}</p>}
          <button onClick={run} disabled={running || !!p.blocked} className="btn-primary w-full justify-center py-3.5 text-base disabled:cursor-not-allowed">
            {running ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> {stage.msg}
              </>
            ) : (
              <>
                {p.actionLabel} <span aria-hidden>→</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
}

export function ToolIcon({ color, path, big }: { color: string; path: string; big?: boolean }) {
  const s = big ? 64 : 44;
  return (
    <div className="grid place-items-center rounded-2xl" style={{ width: s, height: s, background: color + "1a", color }}>
      <svg viewBox="0 0 24 24" width={s / 1.8} height={s / 1.8} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <path d={path} />
      </svg>
    </div>
  );
}

export function Spinner({ msg }: { msg: string }) {
  return (
    <div className="flex flex-col items-center gap-4 py-10">
      <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[var(--color-brand)]" />
      <p className="text-slate-600">{msg}</p>
    </div>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  return <p className="mt-4 max-w-xl rounded-lg bg-red-50 px-4 py-3 text-center text-sm text-red-700">{msg}</p>;
}

/** Peças de formulário da barra lateral */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mb-5">
      <div className="mb-2 text-xs font-semibold tracking-wide text-slate-400 uppercase">{title}</div>
      {children}
    </div>
  );
}

export function Choice<T extends string | number>({
  value,
  options,
  onChange,
  cols = 2,
}: {
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (v: T) => void;
  cols?: number;
}) {
  return (
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`rounded-lg border px-3 py-2 text-left transition ${value === o.value ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand-dark)]" : "border-slate-200 hover:bg-slate-50"}`}
        >
          <div className="text-sm font-semibold">{o.label}</div>
          {o.hint && <div className="mt-0.5 text-xs text-slate-500">{o.hint}</div>}
        </button>
      ))}
    </div>
  );
}
