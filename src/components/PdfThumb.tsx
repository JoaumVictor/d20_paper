import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "../lib/pdfjs";

const cache = new WeakMap<PDFDocumentProxy, Map<number, Promise<{ url: string; w: number; h: number }>>>();

/** Renderiza (uma vez) a página como JPEG pequeno e reaproveita. */
export function renderThumb(pdf: PDFDocumentProxy, pageIndex: number, px = 260) {
  let m = cache.get(pdf);
  if (!m) cache.set(pdf, (m = new Map()));
  let p = m.get(pageIndex);
  if (!p) {
    p = (async () => {
      const page = await pdf.getPage(pageIndex + 1);
      const base = page.getViewport({ scale: 1 });
      const vp = page.getViewport({ scale: px / Math.max(base.width, base.height) });
      const c = document.createElement("canvas");
      c.width = Math.ceil(vp.width);
      c.height = Math.ceil(vp.height);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, c.width, c.height);
      await page.render({ canvas: c, viewport: vp }).promise;
      return { url: c.toDataURL("image/jpeg", 0.82), w: base.width, h: base.height };
    })();
    m.set(pageIndex, p);
  }
  return p;
}

/**
 * Miniatura de página. `rotation` é giro extra (0/90/180/270) aplicado por CSS.
 * Ocupa uma caixa quadrada `size` x `size`.
 */
export function PdfThumb({ pdf, page, rotation = 0, size = 150 }: { pdf: PDFDocumentProxy; page: number; rotation?: number; size?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [img, setImg] = useState<{ url: string; w: number; h: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    renderThumb(pdf, page).then((r) => alive && setImg(r)).catch(() => {});
    return () => {
      alive = false;
    };
  }, [visible, pdf, page]);

  const r = ((rotation % 360) + 360) % 360;
  const sideways = r === 90 || r === 270;
  let w = size, h = size;
  if (img) {
    const [iw, ih] = sideways ? [img.h, img.w] : [img.w, img.h];
    const k = size / Math.max(iw, ih);
    w = iw * k;
    h = ih * k;
  }
  return (
    <div ref={ref} className="grid place-items-center" style={{ width: size, height: size }}>
      {img ? (
        <div className="grid place-items-center" style={{ width: w, height: h }}>
          <img
            src={img.url}
            alt=""
            draggable={false}
            className="max-w-none bg-white shadow-[0_1px_6px_rgba(15,23,42,0.2)] transition-transform duration-200"
            style={{ width: sideways ? h : w, height: sideways ? w : h, transform: `rotate(${r}deg)` }}
          />
        </div>
      ) : (
        <div className="animate-pulse rounded bg-slate-200" style={{ width: size * 0.72, height: size }} />
      )}
    </div>
  );
}
