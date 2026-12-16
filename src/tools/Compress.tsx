import { useState } from "react";
import { ToolShell, Section, Choice } from "../components/ToolShell";
import { PdfThumb } from "../components/PdfThumb";
import { FileCard, PDF_ACCEPT, plural } from "./common";
import { type LoadedPdf, baseName, formatBytes, openPdf } from "../lib/pdfio";
import { compressPdf, type CompressLevel } from "../lib/compress";

export default function Compress() {
  const [files, setFiles] = useState<LoadedPdf[]>([]);
  const [level, setLevel] = useState<CompressLevel>("recommended");
  const add = async (list: File[]) => {
    const loaded: LoadedPdf[] = [];
    for (const f of list) loaded.push(await openPdf(f));
    setFiles((c) => [...c, ...loaded]);
  };
  return (
    <ToolShell
      slug="comprimir-pdf"
      accept={PDF_ACCEPT}
      multiple
      canAddMore
      hasFiles={files.length > 0}
      onFiles={add}
      onReset={() => setFiles([])}
      actionLabel="Comprimir PDF"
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
        <Section title="Nível de compressão">
          <Choice
            cols={1}
            value={level}
            onChange={setLevel}
            options={[
              { value: "extreme", label: "Extrema", hint: "Arquivo bem menor, imagens com menos qualidade" },
              { value: "recommended", label: "Recomendada", hint: "Bom equilíbrio entre tamanho e qualidade" },
              { value: "low", label: "Leve", hint: "Mantém a resolução, comprime um pouco" },
            ]}
          />
          <p className="mt-4 text-xs leading-relaxed text-slate-500">
            O texto continua texto (pesquisável). O ganho vem principalmente das imagens e da estrutura do arquivo — PDFs só de texto costumam diminuir pouco.
          </p>
        </Section>
      }
      run={async () => {
        let before = 0, after = 0;
        const out = [];
        for (const f of files) {
          const r = await compressPdf(f.bytes, level);
          before += f.size;
          after += r.bytes.length;
          out.push({ name: `${baseName(f.name)}_comprimido.pdf`, data: r.bytes });
        }
        const pct = Math.max(0, Math.round((1 - after / before) * 100));
        return {
          files: out,
          zipName: "comprimidos",
          note: pct > 0 ? `${formatBytes(before)} → ${formatBytes(after)} (−${pct}%)` : "Esse PDF já estava otimizado — não deu pra reduzir mais.",
        };
      }}
    />
  );
}
