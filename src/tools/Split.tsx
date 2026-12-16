import { useMemo, useState } from "react";
import { ToolShell, Section, Choice } from "../components/ToolShell";
import { PdfThumb } from "../components/PdfThumb";
import { Checkbox, NumberField, PDF_ACCEPT, plural } from "./common";
import { type LoadedPdf, baseName, openPdf, parseRanges } from "../lib/pdfio";
import { buildPdf, type PageRef } from "../lib/ops";

type Mode = "ranges" | "fixed" | "extract";
const COLORS = ["#ff5a36", "#3e63dd", "#30a46c", "#8e4ec6", "#f5a524", "#12a594", "#e5484d", "#0091ff"];

export default function Split() {
  const [file, setFile] = useState<LoadedPdf | null>(null);
  const [mode, setMode] = useState<Mode>("ranges");
  const [ranges, setRanges] = useState<[number, number][]>([[1, 1]]);
  const [mergeRanges, setMergeRanges] = useState(false);
  const [every, setEvery] = useState(1);
  const [extractAll, setExtractAll] = useState(true);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [selText, setSelText] = useState("");
  const [mergeSelected, setMergeSelected] = useState(true);
  const total = file?.pageCount ?? 0;

  const open = async ([f]: File[]) => {
    const pdf = await openPdf(f);
    setFile(pdf);
    const half = Math.max(1, Math.ceil(pdf.pageCount / 2));
    setRanges(pdf.pageCount > 1 ? [[1, half], [half + 1, pdf.pageCount]] : [[1, 1]]);
    setSelected(new Set());
    setSelText("");
  };

  /** grupos de saída: cada um vira um PDF (índices 1-based) */
  const groups = useMemo((): { pages: number[]; label: string }[] | string => {
    if (!file) return [];
    try {
      if (mode === "ranges") {
        for (const [a, b] of ranges) if (a < 1 || b > total || a > b) throw new Error(`Intervalo ${a}–${b} inválido (o PDF tem ${total} páginas).`);
        const gs = ranges.map(([a, b]) => ({ pages: span(a, b), label: a === b ? `${a}` : `${a}-${b}` }));
        return mergeRanges ? [{ pages: gs.flatMap((g) => g.pages), label: "intervalos" }] : gs;
      }
      if (mode === "fixed") {
        const n = Math.max(1, Math.floor(every));
        const gs = [];
        for (let a = 1; a <= total; a += n) {
          const b = Math.min(total, a + n - 1);
          gs.push({ pages: span(a, b), label: a === b ? `${a}` : `${a}-${b}` });
        }
        return gs;
      }
      const pages = extractAll ? span(1, total) : [...selected].sort((a, b) => a - b);
      if (!pages.length) return "Selecione as páginas (clique nelas) ou digite os números.";
      if (!extractAll && mergeSelected) return [{ pages, label: "paginas" }];
      return pages.map((p) => ({ pages: [p], label: `${p}` }));
    } catch (e) {
      return (e as Error).message;
    }
  }, [file, mode, ranges, mergeRanges, every, extractAll, selected, mergeSelected, total]);

  const groupOf = useMemo(() => {
    const m = new Map<number, number>();
    if (Array.isArray(groups)) groups.forEach((g, gi) => g.pages.forEach((p) => !m.has(p) && m.set(p, gi)));
    return m;
  }, [groups]);

  const toggle = (p: number) => {
    if (mode !== "extract") return;
    setExtractAll(false);
    setSelected((cur) => {
      const s = new Set(cur);
      if (s.has(p)) s.delete(p);
      else s.add(p);
      setSelText(compact([...s]));
      return s;
    });
  };

  return (
    <ToolShell
      slug="dividir-pdf"
      accept={PDF_ACCEPT}
      hasFiles={!!file}
      onFiles={open}
      onReset={() => setFile(null)}
      actionLabel="Dividir PDF"
      blocked={typeof groups === "string" && groups}
      main={
        file && (
          <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))" }}>
            {span(1, total).map((p) => {
              const g = groupOf.get(p);
              const color = g === undefined ? null : COLORS[g % COLORS.length];
              return (
                <button
                  key={p}
                  onClick={() => toggle(p)}
                  className={`relative flex flex-col items-center rounded-xl border-2 bg-white p-2 transition ${mode === "extract" ? "cursor-pointer hover:shadow-md" : "cursor-default"} ${color ? "" : "opacity-45"}`}
                  style={{ borderColor: color ?? "#e2e8f0" }}
                >
                  <PdfThumb pdf={file.proxy} page={p - 1} size={130} />
                  <span className="mt-1 text-xs font-semibold text-slate-600">{p}</span>
                  {color && Array.isArray(groups) && groups.length > 1 && (
                    <span className="absolute top-1.5 left-1.5 rounded px-1.5 text-[10px] font-bold text-white" style={{ background: color }}>
                      {(g ?? 0) + 1}
                    </span>
                  )}
                  {mode === "extract" && !extractAll && selected.has(p) && (
                    <span className="absolute top-1.5 right-1.5 grid h-5 w-5 place-items-center rounded-full bg-[var(--color-brand)] text-xs text-white">✓</span>
                  )}
                </button>
              );
            })}
          </div>
        )
      }
      sidebar={
        <>
          <Section title="Modo">
            <Choice
              cols={1}
              value={mode}
              onChange={setMode}
              options={[
                { value: "ranges", label: "Por intervalos", hint: "Você define quais páginas vão em cada arquivo" },
                { value: "fixed", label: "A cada N páginas", hint: "Corta em partes do mesmo tamanho" },
                { value: "extract", label: "Extrair páginas", hint: "Todas separadas ou só as escolhidas" },
              ]}
            />
          </Section>

          {mode === "ranges" && (
            <Section title="Intervalos">
              {ranges.map(([a, b], i) => (
                <div key={i} className="mb-2 flex items-center gap-2">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                  <span className="text-slate-500">de</span>
                  <input type="number" min={1} max={total} value={a} onChange={(e) => setRanges((r) => r.map((x, j) => (j === i ? [Number(e.target.value), x[1]] : x)))} className="input w-16 text-right" />
                  <span className="text-slate-500">até</span>
                  <input type="number" min={1} max={total} value={b} onChange={(e) => setRanges((r) => r.map((x, j) => (j === i ? [x[0], Number(e.target.value)] : x)))} className="input w-16 text-right" />
                  {ranges.length > 1 && (
                    <button onClick={() => setRanges((r) => r.filter((_, j) => j !== i))} className="ml-auto text-slate-400 hover:text-red-600">
                      ✕
                    </button>
                  )}
                </div>
              ))}
              <button
                onClick={() => setRanges((r) => [...r, [Math.min(total, (r[r.length - 1]?.[1] ?? 0) + 1), total]])}
                className="mt-1 w-full rounded-lg border border-dashed border-slate-300 py-2 font-medium text-slate-600 hover:border-[var(--color-brand)] hover:text-[var(--color-brand)]"
              >
                + Adicionar intervalo
              </button>
              <div className="mt-3">
                <Checkbox checked={mergeRanges} onChange={setMergeRanges}>
                  Juntar todos os intervalos em um único PDF
                </Checkbox>
              </div>
            </Section>
          )}

          {mode === "fixed" && (
            <Section title="Tamanho de cada parte">
              <NumberField label="Páginas por arquivo" value={every} min={1} max={total} onChange={setEvery} />
            </Section>
          )}

          {mode === "extract" && (
            <Section title="Páginas">
              <Choice
                value={extractAll ? "all" : "pick"}
                onChange={(v) => setExtractAll(v === "all")}
                options={[
                  { value: "all", label: "Todas", hint: "1 PDF por página" },
                  { value: "pick", label: "Escolher", hint: "Clique nas páginas" },
                ]}
              />
              {!extractAll && (
                <>
                  <input
                    value={selText}
                    onChange={(e) => {
                      setSelText(e.target.value);
                      try {
                        const s = new Set<number>();
                        for (const [a, b] of parseRanges(e.target.value, total)) span(a, b).forEach((p) => s.add(p));
                        setSelected(s);
                      } catch {
                        /* digitando */
                      }
                    }}
                    placeholder="ex.: 1, 3, 5-8"
                    className="input mt-3 w-full"
                  />
                  <div className="mt-2">
                    <Checkbox checked={mergeSelected} onChange={setMergeSelected}>
                      Juntar as páginas escolhidas em um único PDF
                    </Checkbox>
                  </div>
                </>
              )}
            </Section>
          )}

          {Array.isArray(groups) && (
            <p className="rounded-lg bg-slate-50 px-3 py-2 text-slate-600">
              Vai gerar <strong>{plural(groups.length, "PDF", "PDFs")}</strong>
              {groups.length > 1 && " num arquivo .zip"}.
            </p>
          )}
        </>
      }
      run={async () => {
        if (!file || !Array.isArray(groups)) throw new Error("Configuração inválida.");
        const src = new Map([[file.id, file.bytes]]);
        const base = baseName(file.name);
        const out = [];
        for (const g of groups) {
          const items: PageRef[] = g.pages.map((p) => ({ kind: "page", src: file.id, index: p - 1, rotate: 0 }));
          out.push({ name: `${base}_${g.label}.pdf`, data: await buildPdf(items, src) });
        }
        return { files: out, zipName: `${base}_dividido` };
      }}
    />
  );
}

function span(a: number, b: number) {
  return Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => a + i);
}

function compact(pages: number[]) {
  const s = [...pages].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let i = 0; i < s.length; i++) {
    let j = i;
    while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++;
    parts.push(i === j ? `${s[i]}` : `${s[i]}-${s[j]}`);
    i = j;
  }
  return parts.join(", ");
}
