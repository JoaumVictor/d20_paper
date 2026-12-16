import { useEffect, useState } from "react";
import { ToolShell, Section, Choice } from "../components/ToolShell";
import { ColorField, NumberField, PDF_ACCEPT, PdfPreview, Slider, useDebounced } from "./common";
import { PositionPicker } from "./PositionPicker";
import { type LoadedPdf, baseName, openPdf } from "../lib/pdfio";
import { type NumberOpts, numberPages } from "../lib/ops";
import type { FontFamily } from "../editor/types";

type NPos = NumberOpts["position"];
const FORMATS = ["{n}", "Página {n}", "{n} de {total}", "Página {n} de {total}", "- {n} -"];

export default function PageNumbers() {
  const [file, setFile] = useState<LoadedPdf | null>(null);
  const [o, setO] = useState<NumberOpts>({ position: "bc", margin: 28, start: 1, format: "{n}", fromPage: 1, toPage: 1, fontSize: 11, font: "Helvetica", bold: false, color: "#111827" });
  const [preview, setPreview] = useState<Uint8Array | null>(null);
  const set = (p: Partial<NumberOpts>) => setO((c) => ({ ...c, ...p }));
  const total = file?.pageCount ?? 1;

  const dbo = useDebounced(o, 250);
  useEffect(() => {
    if (!file) return;
    let alive = true;
    numberPages(file.bytes, dbo, true).then((b) => alive && setPreview(b)).catch(console.error);
    return () => {
      alive = false;
    };
  }, [file, dbo]);

  return (
    <ToolShell
      slug="numerar-paginas"
      accept={PDF_ACCEPT}
      hasFiles={!!file}
      onFiles={async ([f]) => {
        const pdf = await openPdf(f);
        setFile(pdf);
        set({ fromPage: 1, toPage: pdf.pageCount });
      }}
      onReset={() => setFile(null)}
      actionLabel="Numerar páginas"
      blocked={!o.format.includes("{n}") && "O formato precisa ter {n}."}
      main={
        <div>
          <PdfPreview bytes={preview} />
          <p className="mt-3 text-center text-xs text-slate-500">Prévia da página {Math.min(o.fromPage, total)}</p>
        </div>
      }
      sidebar={
        <>
          <Section title="Posição">
            <div className="flex items-start gap-4">
              <PositionPicker<NPos> value={o.position} onChange={(position) => set({ position })} allowed={["tl", "tc", "tr", "bl", "bc", "br"]} />
              <div className="flex-1">
                <Slider label="Margem" value={o.margin} min={8} max={80} onChange={(margin) => set({ margin })} format={(v) => `${v} pt`} />
              </div>
            </div>
          </Section>
          <Section title="Formato">
            <Choice cols={1} value={FORMATS.includes(o.format) ? o.format : "custom"} onChange={(f) => f !== "custom" && set({ format: f })} options={[...FORMATS.map((f) => ({ value: f, label: f.replace("{n}", "1").replace("{total}", String(total)) })), { value: "custom", label: "Personalizado" }]} />
            <input value={o.format} onChange={(e) => set({ format: e.target.value })} className="input mt-2 w-full font-mono text-xs" />
            <p className="mt-1 text-xs text-slate-400">Use {"{n}"} para o número e {"{total}"} para o total.</p>
          </Section>
          <Section title="Quais páginas">
            <NumberField label="Da página" value={o.fromPage} min={1} max={total} onChange={(fromPage) => set({ fromPage })} />
            <NumberField label="Até a página" value={o.toPage} min={1} max={total} onChange={(toPage) => set({ toPage })} />
            <NumberField label="Começar contando em" value={o.start} min={0} onChange={(start) => set({ start })} />
          </Section>
          <Section title="Texto">
            <div className="mb-1 flex gap-2">
              <select value={o.font} onChange={(e) => set({ font: e.target.value as FontFamily })} className="input flex-1">
                <option value="Helvetica">Helvetica</option>
                <option value="Times">Times</option>
                <option value="Courier">Courier</option>
              </select>
              <button onClick={() => set({ bold: !o.bold })} className={`input w-10 font-bold ${o.bold ? "border-[var(--color-brand)] text-[var(--color-brand)]" : ""}`}>
                B
              </button>
            </div>
            <Slider label="Tamanho" value={o.fontSize} min={6} max={36} onChange={(fontSize) => set({ fontSize })} format={(v) => `${v} pt`} />
            <ColorField label="Cor" value={o.color} onChange={(color) => set({ color })} />
          </Section>
        </>
      }
      run={async () => ({ files: [{ name: `${baseName(file!.name)}_numerado.pdf`, data: await numberPages(file!.bytes, o) }], zipName: "numerado" })}
    />
  );
}
