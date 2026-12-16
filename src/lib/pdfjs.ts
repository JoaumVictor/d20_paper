import * as pdfjs from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

export { pdfjs };
export type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";

export function loadPdf(bytes: Uint8Array) {
  // pdf.js transfere (detacha) o buffer pro worker: manda uma cópia.
  return pdfjs.getDocument({ data: bytes.slice() }).promise;
}
