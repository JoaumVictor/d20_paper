import { PDFDocument } from "pdf-lib";
import { runQpdf } from "./qpdf";

export interface ProtectOpts {
  password: string;
  allowPrint: boolean;
  allowCopy: boolean;
  allowEdit: boolean;
}

/** AES-256. Com restrições, a senha de dono é aleatória (ninguém remove as restrições). */
export async function protectPdf(bytes: Uint8Array, o: ProtectOpts) {
  const restricted = !o.allowPrint || !o.allowCopy || !o.allowEdit;
  const owner = restricted ? crypto.randomUUID() + crypto.randomUUID() : o.password;
  const r = await runQpdf(bytes, [
    "--encrypt",
    o.password,
    owner,
    "256",
    `--print=${o.allowPrint ? "full" : "none"}`,
    `--extract=${o.allowCopy ? "y" : "n"}`,
    `--modify=${o.allowEdit ? "all" : "none"}`,
    "--",
  ]);
  if (!r.output) throw new Error("Não consegui proteger o PDF.\n" + r.log);
  return r.output;
}

export class WrongPasswordError extends Error {}

/** Remove senha e restrições. Sem senha, tenta abrir direto (PDFs só com senha de permissões). */
export async function unlockPdf(bytes: Uint8Array, password = "") {
  const r = await runQpdf(bytes, [...(password ? [`--password=${password}`] : []), "--decrypt"]);
  if (r.output) return r.output;
  if (/password/i.test(r.log) || (await isEncrypted(bytes))) throw new WrongPasswordError(password ? "Senha incorreta." : "Esse PDF precisa de senha para abrir.");
  throw new Error("Não consegui abrir o PDF. " + r.log);
}

/** Abre sem senha? (PDFs só com restrições abrem; com senha de abertura, não) */
export async function needsPassword(bytes: Uint8Array) {
  const r = await runQpdf(bytes, ["--decrypt"]);
  return !r.output;
}

export async function isEncrypted(bytes: Uint8Array) {
  try {
    await PDFDocument.load(bytes, { updateMetadata: false });
    return false;
  } catch (e) {
    return /encrypt/i.test(String(e));
  }
}
