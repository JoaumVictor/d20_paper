import { PDFDocument } from "pdf-lib";
import { runQpdf } from "./qpdf";
import { loadPdf, type PDFDocumentProxy } from "./pdfjs";

export class PasswordRequiredError extends Error {
  constructor(name: string) {
    super(`"${name}" é protegido por senha. Use a ferramenta Desbloquear PDF primeiro.`);
  }
}

/**
 * Lê um PDF garantindo que dá pra mexer nele com pdf-lib.
 * PDFs com só "senha de permissões" (abrem sem senha) são descriptografados automaticamente.
 */
export async function readPdfBytes(file: File | Blob, name = (file as File).name ?? "arquivo.pdf"): Promise<Uint8Array> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  return normalizePdf(bytes, name);
}

export async function normalizePdf(bytes: Uint8Array, name: string): Promise<Uint8Array> {
  try {
    await PDFDocument.load(bytes, { updateMetadata: false });
    return bytes;
  } catch (err) {
    if (!/encrypt/i.test(String(err))) throw new Error(`Não consegui ler "${name}": ${err instanceof Error ? err.message : err}`);
  }
  const r = await runQpdf(bytes, ["--decrypt"]);
  if (!r.output) throw new PasswordRequiredError(name);
  return r.output;
}

export interface LoadedPdf {
  id: string;
  name: string;
  size: number;
  bytes: Uint8Array;
  proxy: PDFDocumentProxy;
  pageCount: number;
}

let seq = 0;
export async function openPdf(file: File): Promise<LoadedPdf> {
  const bytes = await readPdfBytes(file);
  const proxy = await loadPdf(bytes);
  return { id: `f${++seq}`, name: file.name, size: file.size, bytes, proxy, pageCount: proxy.numPages };
}

export const baseName = (name: string) => name.replace(/\.[^.]+$/, "");

export function formatBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 2 : 1)} MB`;
}

/** "1-3, 5, 8-" -> [[1,3],[5,5],[8,total]] (1-based, validado) */
export function parseRanges(input: string, total: number): [number, number][] {
  const out: [number, number][] = [];
  for (const part of input.split(/[,;\s]+/).filter(Boolean)) {
    const m = part.match(/^(\d*)\s*-\s*(\d*)$|^(\d+)$/);
    if (!m) throw new Error(`Intervalo inválido: "${part}"`);
    let a: number, b: number;
    if (m[3]) a = b = Number(m[3]);
    else {
      a = m[1] ? Number(m[1]) : 1;
      b = m[2] ? Number(m[2]) : total;
    }
    if (a < 1 || b > total || a > b) throw new Error(`Intervalo fora do documento (1–${total}): "${part}"`);
    out.push([a, b]);
  }
  if (!out.length) throw new Error("Informe ao menos um intervalo.");
  return out;
}
