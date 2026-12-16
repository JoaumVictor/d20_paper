import { useState } from "react";
import { ToolShell, Section } from "../components/ToolShell";
import { Checkbox, DocIcon, FileCard, PDF_ACCEPT } from "./common";
import { baseName, formatBytes, readPdfBytes } from "../lib/pdfio";
import { protectPdf } from "../lib/security";

export default function Protect() {
  const [file, setFile] = useState<{ name: string; size: number; bytes: Uint8Array } | null>(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [show, setShow] = useState(false);
  const [perm, setPerm] = useState({ allowPrint: true, allowCopy: true, allowEdit: true });
  const restricted = !perm.allowPrint || !perm.allowCopy || !perm.allowEdit;

  return (
    <ToolShell
      slug="proteger-pdf"
      accept={PDF_ACCEPT}
      hasFiles={!!file}
      onFiles={async ([f]) => setFile({ name: f.name, size: f.size, bytes: await readPdfBytes(f) })}
      onReset={() => {
        setFile(null);
        setPw("");
        setPw2("");
      }}
      actionLabel="Proteger PDF"
      blocked={(pw.length < 4 && "A senha precisa ter pelo menos 4 caracteres.") || (pw !== pw2 && "As senhas não conferem.")}
      main={
        file && (
          <div className="max-w-[220px]">
            <FileCard thumb={<DocIcon label="PDF" color="#1d2433" />} name={file.name} meta={formatBytes(file.size)} />
          </div>
        )
      }
      sidebar={
        <>
          <Section title="Senha para abrir">
            <input type={show ? "text" : "password"} value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Senha" className="input mb-2 w-full" autoComplete="new-password" />
            <input type={show ? "text" : "password"} value={pw2} onChange={(e) => setPw2(e.target.value)} placeholder="Repita a senha" className="input w-full" autoComplete="new-password" />
            <Checkbox checked={show} onChange={setShow}>
              Mostrar senha
            </Checkbox>
          </Section>
          <Section title="Permissões de quem abrir">
            <Checkbox checked={perm.allowPrint} onChange={(v) => setPerm((p) => ({ ...p, allowPrint: v }))}>
              Pode imprimir
            </Checkbox>
            <Checkbox checked={perm.allowCopy} onChange={(v) => setPerm((p) => ({ ...p, allowCopy: v }))}>
              Pode copiar texto e imagens
            </Checkbox>
            <Checkbox checked={perm.allowEdit} onChange={(v) => setPerm((p) => ({ ...p, allowEdit: v }))}>
              Pode editar e comentar
            </Checkbox>
            {restricted && <p className="mt-2 text-xs leading-relaxed text-amber-700">Com restrições, nem quem tem a senha consegue removê-las depois (a senha de dono é aleatória).</p>}
          </Section>
          <p className="text-xs leading-relaxed text-slate-500">Criptografia AES-256. Guarde a senha: não tem como recuperar.</p>
        </>
      }
      run={async () => ({ files: [{ name: `${baseName(file!.name)}_protegido.pdf`, data: await protectPdf(file!.bytes, { password: pw, ...perm }) }], zipName: "protegido" })}
    />
  );
}
