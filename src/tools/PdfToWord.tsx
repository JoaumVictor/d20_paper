import { useState } from "react";
import { ToolShell, Section } from "../components/ToolShell";
import { PdfThumb } from "../components/PdfThumb";
import { FileCard, PDF_ACCEPT, plural } from "./common";
import { type LoadedPdf, baseName, formatBytes, openPdf } from "../lib/pdfio";
import { pdfToDocx } from "../lib/pdfToDocx";

export default function PdfToWord() {
  const [files, setFiles] = useState<LoadedPdf[]>([]);
  return (
    <ToolShell
      slug="pdf-para-word"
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
      actionLabel="Converter para Word"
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
        <Section title="O que é mantido">
          <ul className="list-disc space-y-1.5 pl-4 text-slate-600">
            <li>Texto editável, em parágrafos</li>
            <li>Tamanho, negrito, itálico e família da fonte</li>
            <li>Alinhamento, recuos e espaçamento</li>
            <li>Tamanho das páginas</li>
            <li>Páginas escaneadas entram como imagem</li>
          </ul>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">Tabelas, colunas e imagens dentro de páginas com texto ainda não são reconstruídas.</p>
        </Section>
      }
      run={async () => {
        const out = [];
        for (const f of files) out.push({ name: `${baseName(f.name)}.docx`, data: await pdfToDocx(f.proxy) });
        return { files: out, zipName: "convertidos_word" };
      }}
    />
  );
}
