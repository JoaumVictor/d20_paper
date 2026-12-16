import { useEffect, useMemo, useState } from "react";
import { ToolShell, Section, Choice } from "../components/ToolShell";
import { Checkbox, ColorField, PDF_ACCEPT, PdfPreview, Slider, useDebounced } from "./common";
import { PositionPicker } from "./PositionPicker";
import { type LoadedPdf, baseName, openPdf, parseRanges } from "../lib/pdfio";
import { type Position, type WatermarkOpts, watermark } from "../lib/ops";
import { loadImage } from "../lib/images";
import type { FontFamily } from "../editor/types";

const DEFAULTS: WatermarkOpts = {
  kind: "text",
  text: "CONFIDENCIAL",
  font: "Helvetica",
  bold: true,
  fontSize: 56,
  color: "#ef4444",
  image: null,
  imageScale: 0.4,
  opacity: 0.3,
  rotation: 45,
  position: "mc",
  pages: null,
};

export default function Watermark() {
  const [file, setFile] = useState<LoadedPdf | null>(null);
  const [o, setO] = useState<WatermarkOpts>(DEFAULTS);
  const [rangeText, setRangeText] = useState("");
  const [imgName, setImgName] = useState("");
  const [preview, setPreview] = useState<Uint8Array | null>(null);
  const set = (p: Partial<WatermarkOpts>) => setO((c) => ({ ...c, ...p }));

  const ranges = useMemo(() => {
    if (!file || !rangeText.trim()) return null;
    try {
      return parseRanges(rangeText, file.pageCount);
    } catch (e) {
      return (e as Error).message;
    }
  }, [rangeText, file]);

  const dbo = useDebounced(o, 250);
  useEffect(() => {
    if (!file) return;
    let alive = true;
    watermark(file.bytes, dbo, true).then((b) => alive && setPreview(b)).catch(console.error);
    return () => {
      alive = false;
    };
  }, [file, dbo]);

  const missing = o.kind === "text" ? !o.text.trim() && "Digite o texto da marca d'água." : !o.image && "Escolha uma imagem.";

  return (
    <ToolShell
      slug="marca-dagua"
      accept={PDF_ACCEPT}
      hasFiles={!!file}
      onFiles={async ([f]) => setFile(await openPdf(f))}
      onReset={() => setFile(null)}
      actionLabel="Aplicar marca d'água"
      blocked={missing || (typeof ranges === "string" && ranges)}
      main={
        <div>
          <PdfPreview bytes={preview} />
          <p className="mt-3 text-center text-xs text-slate-500">Prévia da 1ª página</p>
        </div>
      }
      sidebar={
        <>
          <Section title="Tipo">
            <Choice
              value={o.kind}
              onChange={(kind) => set({ kind })}
              options={[
                { value: "text", label: "Texto" },
                { value: "image", label: "Imagem" },
              ]}
            />
          </Section>
          {o.kind === "text" ? (
            <Section title="Texto">
              <input value={o.text} onChange={(e) => set({ text: e.target.value })} className="input mb-2 w-full" placeholder="CONFIDENCIAL" />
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
              <Slider label="Tamanho" value={o.fontSize} min={10} max={150} onChange={(fontSize) => set({ fontSize })} format={(v) => `${v} pt`} />
              <ColorField label="Cor" value={o.color} onChange={(color) => set({ color })} />
            </Section>
          ) : (
            <Section title="Imagem">
              <label className="block cursor-pointer rounded-lg border border-dashed border-slate-300 px-3 py-3 text-center font-medium text-slate-600 hover:border-[var(--color-brand)]">
                {imgName || "Escolher imagem (PNG com fundo transparente fica melhor)"}
                <input
                  type="file"
                  accept="image/*"
                  hidden
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const im = await loadImage(f);
                    setImgName(f.name);
                    set({ image: { bytes: im.bytes, png: im.png, w: im.width, h: im.height } });
                  }}
                />
              </label>
              <Slider label="Largura" value={Math.round(o.imageScale * 100)} min={5} max={100} onChange={(v) => set({ imageScale: v / 100 })} format={(v) => `${v}% da página`} />
            </Section>
          )}
          <Section title="Posição">
            <div className="flex items-start gap-4">
              <PositionPicker<Position> value={o.position === "tile" ? "mc" : o.position} onChange={(position) => set({ position })} />
              <div className="flex-1">
                <Checkbox checked={o.position === "tile"} onChange={(v) => set({ position: v ? "tile" : "mc" })}>
                  Mosaico (repetir na página toda)
                </Checkbox>
              </div>
            </div>
          </Section>
          <Section title="Aparência">
            <Slider label="Transparência" value={Math.round(o.opacity * 100)} min={5} max={100} onChange={(v) => set({ opacity: v / 100 })} format={(v) => `${v}%`} />
            <Slider label="Rotação" value={o.rotation} min={-90} max={90} step={5} onChange={(rotation) => set({ rotation })} format={(v) => `${v}°`} />
          </Section>
          <Section title="Páginas">
            <input value={rangeText} onChange={(e) => setRangeText(e.target.value)} placeholder="Todas (ou ex.: 1-3, 5)" className="input w-full" />
            {typeof ranges === "string" && <p className="mt-1 text-xs text-red-600">{ranges}</p>}
          </Section>
        </>
      }
      run={async () => {
        const bytes = await watermark(file!.bytes, { ...o, pages: Array.isArray(ranges) ? ranges : null });
        return { files: [{ name: `${baseName(file!.name)}_marca-dagua.pdf`, data: bytes }], zipName: "marca" };
      }}
    />
  );
}
