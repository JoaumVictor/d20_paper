import { useState } from "react";
import { ToolShell, Section, Choice } from "../components/ToolShell";
import { PdfThumb } from "../components/PdfThumb";
import { FileCard, PDF_ACCEPT, plural } from "./common";
import { type LoadedPdf, baseName, formatBytes, openPdf } from "../lib/pdfio";
import type { OutputFile } from "../lib/download";
import { canvasToBytes } from "../lib/images";

export default function PdfToJpg() {
  const [files, setFiles] = useState<LoadedPdf[]>([]);
  const [dpi, setDpi] = useState(150);
  const [format, setFormat] = useState<"jpg" | "png">("jpg");
  const pages = files.reduce((n, f) => n + f.pageCount, 0);
  return (
    <ToolShell
      slug="pdf-para-jpg"
      accept={PDF_ACCEPT}
      multiple
      canAddMore
      hasFiles={files.length > 0}
      onFiles={async (list) => {
        const loaded: LoadedPdf[] = [];
        for (const f of list) loaded.push(await openPdf(f));
        setFiles((c) => [...c, ...loaded]);
      }}
      onReset={() => setFiles([])}
      actionLabel={`Converter para ${format.toUpperCase()}`}
      main={
        <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))" }}>
          {files.map((f) => (
            <FileCard
              key={f.id}
              thumb={<PdfThumb pdf={f.proxy} page={0} size={160} />}
              name={f.name}
              meta={`${plural(f.pageCount, "página", "páginas")} · ${formatBytes(f.size)}`}
              onRemove={() => setFiles((c) => c.filter((x) => x.id !== f.id))}
            />
          ))}
        </div>
      }
      sidebar={
        <>
          <Section title="Qualidade">
            <Choice
              value={dpi}
              onChange={setDpi}
              options={[
                { value: 96, label: "Tela", hint: "96 dpi" },
                { value: 150, label: "Normal", hint: "150 dpi" },
                { value: 220, label: "Alta", hint: "220 dpi" },
                { value: 300, label: "Impressão", hint: "300 dpi" },
              ]}
            />
          </Section>
          <Section title="Formato">
            <Choice
              value={format}
              onChange={setFormat}
              options={[
                { value: "jpg", label: "JPG", hint: "menor" },
                { value: "png", label: "PNG", hint: "sem perdas" },
              ]}
            />
          </Section>
          <p className="text-slate-600">Cada página vira uma imagem — {plural(pages, "imagem", "imagens")} no total.</p>
        </>
      }
      run={async () => {
        const out: OutputFile[] = [];
        for (const f of files) {
          const base = baseName(f.name);
          for (let i = 1; i <= f.pageCount; i++) {
            const page = await f.proxy.getPage(i);
            const vp = page.getViewport({ scale: dpi / 72 });
            const c = document.createElement("canvas");
            c.width = Math.ceil(vp.width);
            c.height = Math.ceil(vp.height);
            const ctx = c.getContext("2d")!;
            ctx.fillStyle = "#fff";
            ctx.fillRect(0, 0, c.width, c.height);
            await page.render({ canvas: c, viewport: vp }).promise;
            const data = await canvasToBytes(c, format === "jpg" ? "image/jpeg" : "image/png", 0.9);
            const n = String(i).padStart(String(f.pageCount).length, "0");
            out.push({ name: f.pageCount === 1 ? `${base}.${format}` : `${base}_pagina-${n}.${format}`, data });
            c.width = c.height = 0;
          }
        }
        return { files: out, zipName: files.length === 1 ? `${baseName(files[0].name)}_imagens` : "imagens" };
      }}
    />
  );
}
