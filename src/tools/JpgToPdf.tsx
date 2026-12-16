import { useState } from "react";
import { ToolShell, Section, Choice } from "../components/ToolShell";
import { SortableGrid, move } from "../components/SortableGrid";
import { Checkbox, FileCard, IMG_ACCEPT, plural } from "./common";
import { baseName, formatBytes } from "../lib/pdfio";
import { type LoadedImage, loadImage } from "../lib/images";
import { imagesToPdf, type ImagesToPdfOpts } from "../lib/ops";

export default function JpgToPdf() {
  const [images, setImages] = useState<LoadedImage[]>([]);
  const [opts, setOpts] = useState<ImagesToPdfOpts>({ size: "a4", orientation: "auto", margin: 0 });
  const [single, setSingle] = useState(true);
  const set = (p: Partial<ImagesToPdfOpts>) => setOpts((o) => ({ ...o, ...p }));

  return (
    <ToolShell
      slug="jpg-para-pdf"
      accept={IMG_ACCEPT}
      multiple
      canAddMore
      dropLabel="Selecionar imagens"
      dropHint="JPG, PNG, WEBP, GIF ou BMP"
      hasFiles={images.length > 0}
      onFiles={async (list) => {
        const loaded: LoadedImage[] = [];
        for (const f of list) loaded.push(await loadImage(f));
        setImages((c) => [...c, ...loaded]);
      }}
      onReset={() => {
        images.forEach((i) => URL.revokeObjectURL(i.url));
        setImages([]);
      }}
      actionLabel="Converter para PDF"
      main={
        <SortableGrid
          items={images}
          getKey={(i) => i.id}
          onMove={(a, b) => setImages((c) => move(c, a, b))}
          render={(im) => {
            const sideways = opts.size !== "fit" && (opts.orientation === "landscape" || (opts.orientation === "auto" && im.width > im.height));
            const [pw, ph] = opts.size === "fit" ? [im.width, im.height] : sideways ? [1.414, 1] : [1, 1.414];
            const k = 150 / Math.max(pw, ph);
            return (
              <FileCard
                name={im.name}
                meta={`${im.width}×${im.height} · ${formatBytes(im.bytes.length)}`}
                onRemove={() => setImages((c) => c.filter((x) => x.id !== im.id))}
                thumb={
                  <div className="grid bg-white shadow-[0_1px_6px_rgba(15,23,42,0.2)]" style={{ width: pw * k, height: ph * k, padding: opts.margin ? opts.margin / 8 : 0 }}>
                    <img src={im.url} alt="" draggable={false} className="h-full w-full object-contain" />
                  </div>
                }
              />
            );
          }}
        />
      }
      sidebar={
        <>
          <Section title="Tamanho da página">
            <Choice
              cols={3}
              value={opts.size}
              onChange={(size) => set({ size })}
              options={[
                { value: "a4", label: "A4" },
                { value: "letter", label: "Carta" },
                { value: "fit", label: "Imagem" },
              ]}
            />
          </Section>
          {opts.size !== "fit" && (
            <Section title="Orientação">
              <Choice
                cols={3}
                value={opts.orientation}
                onChange={(orientation) => set({ orientation })}
                options={[
                  { value: "auto", label: "Auto" },
                  { value: "portrait", label: "Retrato" },
                  { value: "landscape", label: "Paisagem" },
                ]}
              />
            </Section>
          )}
          <Section title="Margem">
            <Choice
              cols={3}
              value={opts.margin}
              onChange={(margin) => set({ margin })}
              options={[
                { value: 0, label: "Nenhuma" },
                { value: 20, label: "Pequena" },
                { value: 40, label: "Grande" },
              ]}
            />
          </Section>
          <Checkbox checked={single} onChange={setSingle}>
            Juntar todas as imagens num único PDF
          </Checkbox>
          <p className="mt-3 text-slate-600">{plural(images.length, "imagem", "imagens")} · arraste para mudar a ordem</p>
        </>
      }
      run={async () => {
        if (single) return { files: [{ name: `${baseName(images[0].name)}${images.length > 1 ? "_e_outras" : ""}.pdf`, data: await imagesToPdf(images, opts) }], zipName: "imagens" };
        const out = [];
        for (const im of images) out.push({ name: `${baseName(im.name)}.pdf`, data: await imagesToPdf([im], opts) });
        return { files: out, zipName: "imagens_pdf" };
      }}
    />
  );
}
