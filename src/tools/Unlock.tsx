import { useState } from "react";
import { ToolShell, Section } from "../components/ToolShell";
import { DocIcon, FileCard, PDF_ACCEPT } from "./common";
import { baseName, formatBytes } from "../lib/pdfio";
import { isEncrypted, needsPassword, unlockPdf } from "../lib/security";

export default function Unlock() {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array; locked: boolean } | null>(null);
  const [pw, setPw] = useState("");

  return (
    <ToolShell
      slug="desbloquear-pdf"
      accept={PDF_ACCEPT}
      hasFiles={!!file}
      onFiles={async ([f]) => {
        const bytes = new Uint8Array(await f.arrayBuffer());
        if (!(await isEncrypted(bytes))) throw new Error(`"${f.name}" não tem senha nem restrições — não há o que desbloquear.`);
        setFile({ name: f.name, size: f.size, bytes, locked: await needsPassword(bytes) });
      }}
      onReset={() => {
        setFile(null);
        setPw("");
      }}
      actionLabel="Desbloquear PDF"
      blocked={file?.locked && !pw && "Digite a senha do PDF."}
      main={
        file && (
          <div className="max-w-[220px]">
            <FileCard thumb={<DocIcon label="PDF" color="#1d2433" />} name={file.name} meta={formatBytes(file.size)} badge={<span className="absolute top-2 left-2 text-lg">🔒</span>} />
          </div>
        )
      }
      sidebar={
        file?.locked ? (
          <Section title="Senha do PDF">
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Senha para abrir" className="input w-full" autoFocus />
            <p className="mt-2 text-xs leading-relaxed text-slate-500">Esse PDF pede senha para abrir. Com ela, o D20 Paper gera uma cópia sem senha e sem restrições.</p>
          </Section>
        ) : (
          <p className="rounded-lg bg-emerald-50 px-3 py-2.5 leading-relaxed text-emerald-900">
            Esse PDF abre sem senha, mas tem restrições (imprimir, copiar ou editar). Dá pra remover direto.
          </p>
        )
      }
      run={async () => ({ files: [{ name: `${baseName(file!.name)}_desbloqueado.pdf`, data: await unlockPdf(file!.bytes, pw) }], zipName: "desbloqueado" })}
    />
  );
}
