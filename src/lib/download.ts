import { zipSync } from "fflate";

export interface OutputFile {
  name: string;
  data: Uint8Array | Blob;
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30_000);
}

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
  zip: "application/zip",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export function toBlob(f: OutputFile) {
  if (f.data instanceof Blob) return f.data;
  return new Blob([f.data as BlobPart], { type: MIME[f.name.split(".").pop()!.toLowerCase()] ?? "application/octet-stream" });
}

/** Um arquivo sai como está; vários viram um .zip. */
export async function bundle(files: OutputFile[], zipName: string): Promise<{ blob: Blob; name: string }> {
  if (files.length === 1) return { blob: toBlob(files[0]), name: files[0].name };
  const entries: Record<string, Uint8Array> = {};
  const used = new Set<string>();
  for (const f of files) {
    let n = f.name;
    for (let i = 2; used.has(n); i++) n = f.name.replace(/(\.[^.]+)$/, ` (${i})$1`);
    used.add(n);
    entries[n] = f.data instanceof Blob ? new Uint8Array(await f.data.arrayBuffer()) : f.data;
  }
  // PDFs/JPGs já são comprimidos: guardar sem recompressão
  const zipped = zipSync(entries, { level: 0 });
  return { blob: new Blob([zipped as BlobPart], { type: MIME.zip }), name: zipName.endsWith(".zip") ? zipName : `${zipName}.zip` };
}
