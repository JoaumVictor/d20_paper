import { useEffect, useRef } from "react";

export function ConfirmLeave({
  onStay,
  onLeave,
  onSaveAndLeave,
  saving,
}: {
  onStay: () => void;
  onLeave: () => void;
  onSaveAndLeave: () => void;
  saving: boolean;
}) {
  const stayRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    stayRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onStay();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onStay]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-900/40 p-4 backdrop-blur-[2px]" onPointerDown={onStay}>
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="leave-title"
        className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="grid h-11 w-11 place-items-center rounded-full bg-amber-100 text-amber-600">
          <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 001.7 3h17a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z" />
          </svg>
        </div>
        <h2 id="leave-title" className="mt-4 text-lg font-bold">Sair sem salvar?</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
          Você tem alterações que ainda não foram baixadas. Se sair agora, <strong>vai perder tudo o que não salvou</strong>.
        </p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button onClick={onLeave} className="rounded-lg px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50">
            Sair sem salvar
          </button>
          <button ref={stayRef} onClick={onStay} className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
            Continuar editando
          </button>
          <button onClick={onSaveAndLeave} disabled={saving} className="btn-primary justify-center">
            {saving ? "Gerando…" : "Baixar e sair"}
          </button>
        </div>
      </div>
    </div>
  );
}
