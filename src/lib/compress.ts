import { PDFArray, PDFDocument, PDFName, PDFNumber, PDFRawStream, PDFRef, PDFDict } from "pdf-lib";
import { unzlibSync } from "fflate";
import { runQpdf } from "./qpdf";
import { canvasToBytes } from "./images";

export type CompressLevel = "low" | "recommended" | "extreme";

const LEVELS: Record<CompressLevel, { maxDim: number; quality: number }> = {
  low: { maxDim: Infinity, quality: 0.82 },
  recommended: { maxDim: 1800, quality: 0.68 },
  extreme: { maxDim: 1100, quality: 0.5 },
};

function componentsOf(doc: PDFDocument, cs: unknown): number | null {
  if (cs instanceof PDFName) return cs === PDFName.of("DeviceRGB") ? 3 : cs === PDFName.of("DeviceGray") ? 1 : null;
  if (cs instanceof PDFArray && cs.get(0) === PDFName.of("ICCBased")) {
    const icc = doc.context.lookup(cs.get(1));
    const n = icc instanceof PDFRawStream ? icc.dict.lookup(PDFName.of("N")) : null;
    const v = n instanceof PDFNumber ? n.asNumber() : null;
    return v === 1 || v === 3 ? v : null;
  }
  return null;
}

async function decode(doc: PDFDocument, s: PDFRawStream): Promise<ImageBitmap | null> {
  const d = s.dict;
  const filter = d.lookup(PDFName.of("Filter"));
  const f = filter instanceof PDFArray ? (filter.size() === 1 ? filter.lookup(0) : null) : filter;
  if (d.lookup(PDFName.of("ImageMask")) || d.lookup(PDFName.of("Decode"))) return null;
  const bpc = d.lookup(PDFName.of("BitsPerComponent"));
  if (!(bpc instanceof PDFNumber) || bpc.asNumber() !== 8) return null;
  const n = componentsOf(doc, d.lookup(PDFName.of("ColorSpace")));
  if (!n) return null;
  const W = (d.lookup(PDFName.of("Width")) as PDFNumber).asNumber();
  const H = (d.lookup(PDFName.of("Height")) as PDFNumber).asNumber();

  if (f === PDFName.of("DCTDecode")) {
    return createImageBitmap(new Blob([s.contents as BlobPart], { type: "image/jpeg" })).catch(() => null);
  }
  if (f === PDFName.of("FlateDecode")) {
    const parms = d.lookup(PDFName.of("DecodeParms"));
    if (parms instanceof PDFDict) {
      const pred = parms.lookup(PDFName.of("Predictor"));
      if (pred instanceof PDFNumber && pred.asNumber() > 1) return null;
    }
    let raw: Uint8Array;
    try {
      raw = unzlibSync(s.contents);
    } catch {
      return null;
    }
    if (raw.length < W * H * n) return null;
    const rgba = new Uint8ClampedArray(W * H * 4);
    for (let i = 0, j = 0; i < W * H; i++, j += n) {
      rgba[i * 4] = raw[j];
      rgba[i * 4 + 1] = raw[n === 3 ? j + 1 : j];
      rgba[i * 4 + 2] = raw[n === 3 ? j + 2 : j];
      rgba[i * 4 + 3] = 255;
    }
    return createImageBitmap(new ImageData(rgba, W, H));
  }
  return null;
}

export interface CompressResult {
  bytes: Uint8Array;
  images: number;
}

/**
 * 1) recomprime imagens (JPEG com qualidade menor, reduzindo resolução exagerada)
 * 2) qpdf: object streams + recompressão flate máxima + remove recursos órfãos
 */
export async function compressPdf(input: Uint8Array, level: CompressLevel, onProgress?: (msg: string) => void): Promise<CompressResult> {
  const { maxDim, quality } = LEVELS[level];
  const doc = await PDFDocument.load(input);
  const targets: [PDFRef, PDFRawStream][] = [];
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (obj instanceof PDFRawStream && obj.dict.lookup(PDFName.of("Subtype")) === PDFName.of("Image") && obj.contents.length > 12_000) {
      targets.push([ref, obj]);
    }
  }

  let changed = 0;
  for (let k = 0; k < targets.length; k++) {
    const [ref, s] = targets[k];
    onProgress?.(`Otimizando imagens (${k + 1}/${targets.length})…`);
    const bmp = await decode(doc, s);
    if (!bmp) continue;
    const masked = !!(s.dict.lookup(PDFName.of("SMask")) || s.dict.lookup(PDFName.of("Mask")));
    const scale = masked ? 1 : Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * scale)), h = Math.max(1, Math.round(bmp.height * scale));
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const jpg = await canvasToBytes(c, "image/jpeg", quality);
    if (jpg.length > s.contents.length * 0.9) continue;

    const dict: Record<string, unknown> = {
      Type: "XObject",
      Subtype: "Image",
      Width: w,
      Height: h,
      ColorSpace: "DeviceRGB",
      BitsPerComponent: 8,
      Filter: "DCTDecode",
    };
    const next = doc.context.stream(jpg, dict as never);
    for (const key of ["SMask", "Mask", "Interpolate", "Intent", "OC", "Metadata"]) {
      const v = s.dict.get(PDFName.of(key));
      if (v) next.dict.set(PDFName.of(key), v);
    }
    doc.context.assign(ref, next);
    changed++;
  }

  onProgress?.("Reorganizando a estrutura do PDF…");
  const mid = await doc.save({ useObjectStreams: true });
  const q = await runQpdf(mid, ["--object-streams=generate", "--compress-streams=y", "--recompress-flate", "--compression-level=9", "--remove-unreferenced-resources=yes"]);
  const best = [input, mid, q.output].filter((b): b is Uint8Array => !!b).sort((a, b) => a.length - b.length)[0];
  return { bytes: best, images: changed };
}
