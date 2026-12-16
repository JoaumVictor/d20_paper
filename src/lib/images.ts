import type { ImageInput } from "./ops";

export interface LoadedImage extends ImageInput {
  id: string;
  name: string;
  url: string; // object URL para miniatura
}

/** Orientação EXIF de um JPEG (1 = normal). */
export function jpegOrientation(b: Uint8Array): number {
  if (b[0] !== 0xff || b[1] !== 0xd8) return 1;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return 1;
    const marker = b[i + 1];
    const len = (b[i + 2] << 8) | b[i + 3];
    if (marker === 0xe1 && b[i + 4] === 0x45 && b[i + 5] === 0x78 && b[i + 6] === 0x69 && b[i + 7] === 0x66) {
      const t = i + 10;
      const le = b[t] === 0x49;
      const r16 = (o: number) => (le ? b[o] | (b[o + 1] << 8) : (b[o] << 8) | b[o + 1]);
      const r32 = (o: number) => (le ? (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0 : ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0);
      const ifd = t + r32(t + 4);
      if (ifd + 2 > b.length) return 1;
      const n = r16(ifd);
      for (let k = 0; k < n; k++) {
        const e = ifd + 2 + k * 12;
        if (e + 10 > b.length) break;
        if (r16(e) === 0x0112) return r16(e + 8);
      }
      return 1;
    }
    if (marker === 0xda) return 1;
    i += 2 + len;
  }
  return 1;
}

export function canvasToBytes(c: HTMLCanvasElement, type: "image/jpeg" | "image/png", quality = 0.92): Promise<Uint8Array> {
  return new Promise((res, rej) =>
    c.toBlob(async (b) => (b ? res(new Uint8Array(await b.arrayBuffer())) : rej(new Error("Falha ao gerar imagem"))), type, quality),
  );
}

let seq = 0;
/** Lê qualquer imagem que o navegador abre e devolve JPEG/PNG pronto pro pdf-lib (com EXIF aplicado). */
export async function loadImage(file: File): Promise<LoadedImage> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const isJpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const isPng = bytes[0] === 0x89 && bytes[1] === 0x50;
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(new Blob([bytes as BlobPart], { type: file.type }));
  } catch {
    throw new Error(`Não consegui abrir a imagem "${file.name}".`);
  }
  const base = { id: `i${++seq}`, name: file.name, url: URL.createObjectURL(file), width: bmp.width, height: bmp.height };
  if ((isJpeg && jpegOrientation(bytes) === 1) || isPng) return { ...base, bytes, png: isPng };

  // webp, gif, bmp, JPEG girado pelo EXIF…: redesenha (createImageBitmap já aplica o EXIF)
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext("2d")!.drawImage(bmp, 0, 0);
  const png = !isJpeg;
  return { ...base, bytes: await canvasToBytes(c, png ? "image/png" : "image/jpeg", 0.92), png };
}
