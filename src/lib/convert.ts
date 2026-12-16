import { PDFDocument } from "pdf-lib";

export type InputKind = "pdf" | "docx" | "doc";

export const ACCEPT = ".pdf,.docx,.doc,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword";

export function kindOf(file: File): InputKind | null {
  const ext = file.name.toLowerCase().split(".").pop();
  if (ext === "pdf" || file.type === "application/pdf") return "pdf";
  if (ext === "docx") return "docx";
  if (ext === "doc") return "doc";
  return null;
}

const CONVERTER_URL = import.meta.env.VITE_CONVERTER_URL || "/api/convert";

/** Conversão de alta fidelidade no servidor (LibreOffice via Gotenberg). */
async function convertOnServer(file: File): Promise<Uint8Array> {
  const form = new FormData();
  form.append("files", file, file.name);
  const res = await fetch(CONVERTER_URL, { method: "POST", body: form });
  if (!res.ok) throw new Error(`Conversor respondeu ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  // Proxy sem backend às vezes devolve HTML: confere a assinatura %PDF
  if (!(buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46)) {
    throw new Error("Conversor não devolveu um PDF");
  }
  return buf;
}

/**
 * Plano B, 100% no navegador: renderiza o DOCX como HTML e "fotografa" cada página.
 * O texto vira imagem (dá pra anotar/cobrir/escrever por cima, mas não editar o texto original).
 */
async function convertDocxInBrowser(file: File): Promise<Uint8Array> {
  const [{ renderAsync }, { default: html2canvas }] = await Promise.all([import("docx-preview"), import("html2canvas")]);
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:-100000px;top:0;width:1200px;background:#fff;";
  document.body.appendChild(host);
  try {
    await renderAsync(await file.arrayBuffer(), host, undefined, {
      inWrapper: false,
      breakPages: true,
      ignoreLastRenderedPageBreak: false,
      experimental: true,
    });
    await document.fonts.ready;
    const sections = Array.from(host.querySelectorAll<HTMLElement>("section.docx"));
    if (sections.length === 0) throw new Error("Não consegui ler esse DOCX");
    const pdf = await PDFDocument.create();
    for (const sec of sections) {
      const canvas = await html2canvas(sec, { scale: 2, backgroundColor: "#ffffff", logging: false });
      const jpg = await pdf.embedJpg(canvas.toDataURL("image/jpeg", 0.92));
      // CSS px -> pt
      const w = sec.offsetWidth * 0.75;
      const h = sec.offsetHeight * 0.75;
      pdf.addPage([w, h]).drawImage(jpg, { x: 0, y: 0, width: w, height: h });
    }
    return await pdf.save();
  } finally {
    host.remove();
  }
}

export async function toPdf(file: File, onStatus?: (s: string) => void): Promise<{ bytes: Uint8Array; warning?: string }> {
  const kind = kindOf(file);
  if (!kind) throw new Error("Formato não suportado. Envie PDF, DOCX ou DOC.");
  if (kind === "pdf") return { bytes: new Uint8Array(await file.arrayBuffer()) };

  onStatus?.("Convertendo documento para PDF…");
  try {
    return { bytes: await convertOnServer(file) };
  } catch (err) {
    console.warn("[d20-paper] conversor indisponível:", err);
    if (kind === "doc") {
      throw new Error(
        "Arquivos .doc (Word 97-2003) precisam do conversor, que está offline agora. Salve como .docx ou PDF e tente de novo.",
      );
    }
    onStatus?.("Conversor offline — convertendo no navegador…");
    return {
      bytes: await convertDocxInBrowser(file),
      warning:
        "Conversão feita no navegador: o texto original virou imagem. Você pode cobrir e escrever por cima, mas a ferramenta \"Editar texto\" não encontra texto nesse arquivo.",
    };
  }
}
