import { useState } from "react";
import { ToolShell, Section } from "../components/ToolShell";
import { PdfThumb } from "../components/PdfThumb";
import { SortableGrid, move } from "../components/SortableGrid";
import { FileCard, PDF_ACCEPT, plural } from "./common";
import { type LoadedPdf, baseName, formatBytes, openPdf } from "../lib/pdfio";
import { buildPdf, type PageRef } from "../lib/ops";

export default function Merge() {
  const [files, setFiles] = useState<LoadedPdf[]>([]);
  const add = async (list: File[]) => {
    const loaded: LoadedPdf[] = [];
    for (const f of list) loaded.push(await openPdf(f));
    setFiles((cur) => [...cur, ...loaded]);
  };
  const sort = (dir: 1 | -1) => setFiles((cur) => [...cur].sort((a, b) => dir * a.name.localeCompare(b.name, "pt-BR", { numeric: true })));
  const totalPages = files.reduce((n, f) => n + f.pageCount, 0);

  return (
    <ToolShell
      slug="juntar-pdf"
      accept={PDF_ACCEPT}
      multiple
      canAddMore
      hasFiles={files.length > 0}
      onFiles={add}
      onReset={() => setFiles([])}
      actionLabel="Juntar PDF"
      blocked={files.length < 2 && "Adicione pelo menos 2 PDFs."}
      main={
        <SortableGrid
          items={files}
          getKey={(f) => f.id}
          onMove={(a, b) => setFiles((cur) => move(cur, a, b))}
          render={(f) => (
            <FileCard
              thumb={<PdfThumb pdf={f.proxy} page={0} size={160} />}
              name={f.name}
              meta={`${plural(f.pageCount, "página", "páginas")} · ${formatBytes(f.size)}`}
              onRemove={() => setFiles((cur) => cur.filter((x) => x.id !== f.id))}
            />
          )}
        />
      }
      sidebar={
        <>
          <p className="mb-5 rounded-lg bg-sky-50 px-3 py-2.5 text-sky-900">Arraste os arquivos para definir a ordem. O PDF final segue a ordem da tela.</p>
          <Section title="Resumo">
            <p className="text-slate-700">
              {plural(files.length, "arquivo", "arquivos")} · {plural(totalPages, "página", "páginas")}
            </p>
          </Section>
          <Section title="Ordenar">
            <div className="flex gap-2">
              <button onClick={() => sort(1)} className="flex-1 rounded-lg border border-slate-200 py-2 font-medium hover:bg-slate-50">Nome A→Z</button>
              <button onClick={() => sort(-1)} className="flex-1 rounded-lg border border-slate-200 py-2 font-medium hover:bg-slate-50">Nome Z→A</button>
            </div>
          </Section>
        </>
      }
      run={async () => {
        const items: PageRef[] = files.flatMap((f) => [...Array(f.pageCount).keys()].map((i) => ({ kind: "page" as const, src: f.id, index: i, rotate: 0 })));
        const bytes = await buildPdf(items, new Map(files.map((f) => [f.id, f.bytes])));
        return { files: [{ name: `${baseName(files[0].name)}_juntado.pdf`, data: bytes }], zipName: "juntado" };
      }}
    />
  );
}
