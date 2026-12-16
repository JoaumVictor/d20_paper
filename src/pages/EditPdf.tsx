import { useState } from "react";
import { Dropzone } from "../components/Dropzone";
import { Editor } from "../editor/Editor";
import type { LoadedDoc, PageInfo } from "../editor/types";
import { ACCEPT, kindOf, toPdf } from "../lib/convert";
import { type PDFDocumentProxy, loadPdf } from "../lib/pdfjs";
import type { Matrix } from "../lib/geometry";
import { normalizePdf } from "../lib/pdfio";

export function EditPdf({ mode = "edit" }: { mode?: "edit" | "sign" }) {
  const [doc, setDoc] = useState<{ doc: LoadedDoc; pdf: PDFDocumentProxy } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const open = async (file: File) => {
    setError(null);
    if (!kindOf(file)) {
      setError("Formato não suportado. Envie um PDF, DOCX ou DOC.");
      return;
    }
    try {
      setStatus("Abrindo arquivo…");
      const converted = await toPdf(file, setStatus);
      const bytes = await normalizePdf(converted.bytes, file.name);
      const warning = converted.warning;
      setStatus("Lendo páginas…");
      const pdf = await loadPdf(bytes);
      const pages: PageInfo[] = [];
      for (let i = 0; i < pdf.numPages; i++) {
        const p = await pdf.getPage(i + 1);
        const vp = p.getViewport({ scale: 1 });
        pages.push({ index: i, width: vp.width, height: vp.height, transform: vp.transform as Matrix });
      }
      setDoc({ doc: { name: file.name, bytes, pages, warning }, pdf });
    } catch (err) {
      console.error(err);
      const msg = err instanceof Error ? err.message : String(err);
      setError(/password/i.test(msg) ? "Esse PDF é protegido por senha. Use a ferramenta Desbloquear PDF primeiro." : msg);
    } finally {
      setStatus(null);
    }
  };

  if (doc) {
    return (
      <Editor
        mode={mode}
        key={doc.doc.name + doc.doc.bytes.length}
        doc={doc.doc}
        pdf={doc.pdf}
        onClose={() => {
          doc.pdf.loadingTask.destroy();
          setDoc(null);
        }}
      />
    );
  }

  return (
    <main className="flex min-h-[calc(100vh-var(--header-h))] flex-col items-center bg-slate-50 px-6 pt-16">
      <h1 className="text-center text-4xl font-extrabold tracking-tight">{mode === "sign" ? "Assinar PDF" : "Editar PDF"}</h1>
      <p className="mt-3 max-w-xl text-center text-lg text-slate-600">
        {mode === "sign"
          ? "Desenhe, digite ou envie a foto da sua assinatura e posicione onde quiser. Também dá pra adicionar data, nome e rubricas."
          : "Reescreva o texto do documento, adicione textos, imagens, formas, marca-texto e desenhos. Funciona com PDF, DOCX e DOC."}
      </p>
      <div className="mt-10 flex w-full justify-center">
        {status ? (
          <div className="flex flex-col items-center gap-4 py-10">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-slate-200 border-t-[var(--color-brand)]" />
            <p className="text-slate-600">{status}</p>
          </div>
        ) : (
          <Dropzone accept={ACCEPT} onFile={open} label="Selecionar arquivo" hint="ou arraste e solte aqui · PDF, DOCX ou DOC" />
        )}
      </div>
      {error && <p className="mt-4 max-w-xl rounded-lg bg-red-50 px-4 py-3 text-center text-sm text-red-700">{error}</p>}
    </main>
  );
}
