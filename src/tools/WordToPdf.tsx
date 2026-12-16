import { useState } from "react";
import { ToolShell, Section } from "../components/ToolShell";
import { DocIcon, FileCard, WORD_ACCEPT } from "./common";
import { baseName, formatBytes } from "../lib/pdfio";
import { kindOf, toPdf } from "../lib/convert";

type Item = { id: string; file: File };
let seq = 0;

export default function WordToPdf() {
  const [items, setItems] = useState<Item[]>([]);
  return (
    <ToolShell
      slug="word-para-pdf"
      accept={WORD_ACCEPT}
      multiple
      canAddMore
      dropHint="ou arraste e solte aqui · DOCX ou DOC"
      hasFiles={items.length > 0}
      onFiles={(list) => {
        const ok = list.filter((f) => kindOf(f) === "docx" || kindOf(f) === "doc");
        if (!ok.length) throw new Error("Envie arquivos .docx ou .doc.");
        setItems((c) => [...c, ...ok.map((file) => ({ id: `w${++seq}`, file }))]);
      }}
      onReset={() => setItems([])}
      actionLabel="Converter para PDF"
      main={
        <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))" }}>
          {items.map((it) => (
            <FileCard
              key={it.id}
              thumb={<DocIcon label={kindOf(it.file)!.toUpperCase()} color="#3e63dd" />}
              name={it.file.name}
              meta={formatBytes(it.file.size)}
              onRemove={() => setItems((c) => c.filter((x) => x.id !== it.id))}
            />
          ))}
        </div>
      }
      sidebar={
        <Section title="Como funciona">
          <p className="leading-relaxed text-slate-600">
            A conversão usa o LibreOffice (conversor D20) e mantém fontes, tabelas, imagens e quebras de página.
          </p>
          <p className="mt-3 leading-relaxed text-slate-500">
            Se o conversor estiver fora do ar, arquivos <strong>.docx</strong> são convertidos no navegador (o texto vira imagem). Arquivos <strong>.doc</strong> precisam do conversor.
          </p>
        </Section>
      }
      run={async () => {
        const out = [];
        let fallback = false;
        for (const it of items) {
          const r = await toPdf(it.file);
          fallback ||= !!r.warning;
          out.push({ name: `${baseName(it.file.name)}.pdf`, data: r.bytes });
        }
        return { files: out, zipName: "convertidos", note: fallback ? "Conversor offline: feito no navegador (texto como imagem)." : undefined };
      }}
    />
  );
}
