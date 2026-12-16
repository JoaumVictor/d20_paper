import { useState } from "react";
import { ToolShell, Section } from "../components/ToolShell";
import { PdfThumb } from "../components/PdfThumb";
import { SortableGrid, move } from "../components/SortableGrid";
import { PDF_ACCEPT, plural } from "./common";
import { type LoadedPdf, baseName, openPdf } from "../lib/pdfio";
import { buildPdf, type PageRef } from "../lib/ops";

type Item = { key: string; file: string; index: number; rotate: number } | { key: string; blank: true; w: number; h: number; rotate: number };

let k = 0;
const key = () => `p${++k}`;

/** Organizar (reordenar/excluir/duplicar/inserir/girar) e Girar (só girar) usam a mesma tela. */
export default function Organize({ rotateOnly = false }: { rotateOnly?: boolean }) {
  const [files, setFiles] = useState<LoadedPdf[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const byId = new Map(files.map((f) => [f.id, f]));

  const add = async (list: File[]) => {
    const loaded: LoadedPdf[] = [];
    for (const f of list) loaded.push(await openPdf(f));
    setFiles((c) => [...c, ...loaded]);
    setItems((c) => [...c, ...loaded.flatMap((f) => [...Array(f.pageCount).keys()].map((i) => ({ key: key(), file: f.id, index: i, rotate: 0 })))]);
  };

  const rot = (i: number, d: number) => setItems((c) => c.map((it, j) => (j === i ? { ...it, rotate: (it.rotate + d + 360) % 360 } : it)));
  const rotAll = (d: number) => setItems((c) => c.map((it) => ({ ...it, rotate: (it.rotate + d + 360) % 360 })));
  const blankAfter = (i: number) =>
    setItems((c) => {
      const ref = c[i] ?? c[c.length - 1];
      // página em branco: A4, ou o mesmo tamanho da anterior se ela também for em branco
      let w = 595.28, h = 841.89;
      if (ref && "blank" in ref) [w, h] = [ref.w, ref.h];
      const n = [...c];
      n.splice(i + 1, 0, { key: key(), blank: true, w, h, rotate: 0 });
      return n;
    });

  const changed = items.some((i) => i.rotate);
  const fileName = files.length === 1 ? baseName(files[0].name) : "documento";

  return (
    <ToolShell
      slug={rotateOnly ? "girar-pdf" : "organizar-pdf"}
      accept={PDF_ACCEPT}
      multiple
      canAddMore
      hasFiles={files.length > 0}
      onFiles={add}
      onReset={() => {
        setFiles([]);
        setItems([]);
      }}
      actionLabel={rotateOnly ? "Girar PDF" : "Organizar PDF"}
      blocked={(items.length === 0 && "Não sobrou nenhuma página.") || (rotateOnly && !changed && "Clique nas páginas (ou use os botões) para girar.")}
      main={
        <SortableGrid
          items={items}
          itemWidth={170}
          getKey={(it) => it.key}
          onMove={(a, b) => !rotateOnly && setItems((c) => move(c, a, b))}
          render={(it, i) => (
            <div className="group relative flex flex-col items-center rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm hover:shadow-md">
              <button onClick={() => rotateOnly && rot(i, 90)} className={rotateOnly ? "cursor-pointer" : "cursor-grab"} title={rotateOnly ? "Clique para girar 90°" : "Arraste para reordenar"}>
                {"blank" in it ? (
                  <div className="grid h-[150px] w-[150px] place-items-center">
                    <div
                      className="bg-white shadow-[0_1px_6px_rgba(15,23,42,0.2)] transition-transform"
                      style={{ width: (150 * it.w) / Math.max(it.w, it.h), height: (150 * it.h) / Math.max(it.w, it.h), transform: `rotate(${it.rotate}deg)` }}
                    />
                  </div>
                ) : (
                  <PdfThumb pdf={byId.get(it.file)!.proxy} page={it.index} rotation={it.rotate} size={150} />
                )}
              </button>
              <div className="mt-1.5 flex w-full items-center justify-between text-[11px] text-slate-500">
                <span className="font-semibold text-slate-700">{i + 1}</span>
                <span className="truncate pl-2">{"blank" in it ? "em branco" : files.length > 1 ? `${byId.get(it.file)!.name} · p${it.index + 1}` : `pág. ${it.index + 1}`}</span>
              </div>
              {it.rotate !== 0 && <span className="absolute top-2 left-2 rounded bg-[var(--color-brand)] px-1.5 text-[10px] font-bold text-white">{it.rotate}°</span>}
              <div className="absolute top-2 right-2 hidden gap-1 group-hover:flex">
                <Btn title="Girar à esquerda" onClick={() => rot(i, -90)}>↺</Btn>
                <Btn title="Girar à direita" onClick={() => rot(i, 90)}>↻</Btn>
                {!rotateOnly && (
                  <>
                    <Btn title="Duplicar" onClick={() => setItems((c) => [...c.slice(0, i + 1), { ...it, key: key() }, ...c.slice(i + 1)])}>⧉</Btn>
                    <Btn title="Excluir" danger onClick={() => setItems((c) => c.filter((_, j) => j !== i))}>✕</Btn>
                  </>
                )}
              </div>
              {!rotateOnly && (
                <button
                  title="Inserir página em branco depois desta"
                  onClick={() => blankAfter(i)}
                  className="absolute top-1/2 -right-4 z-10 hidden h-7 w-7 -translate-y-1/2 place-items-center rounded-full bg-[var(--color-brand)] text-lg leading-none text-white shadow group-hover:grid"
                >
                  +
                </button>
              )}
            </div>
          )}
        />
      }
      sidebar={
        <>
          <p className="mb-5 rounded-lg bg-sky-50 px-3 py-2.5 text-sky-900">
            {rotateOnly
              ? "Clique numa página para girá-la 90°. Passe o mouse para girar para o outro lado."
              : "Arraste para reordenar. Passe o mouse numa página para girar, duplicar, excluir ou inserir uma página em branco."}
          </p>
          <Section title="Todas as páginas">
            <div className="flex gap-2">
              <button onClick={() => rotAll(-90)} className="flex-1 rounded-lg border border-slate-200 py-2 font-medium hover:bg-slate-50">↺ Esquerda</button>
              <button onClick={() => rotAll(90)} className="flex-1 rounded-lg border border-slate-200 py-2 font-medium hover:bg-slate-50">↻ Direita</button>
            </div>
            {!rotateOnly && (
              <div className="mt-2 flex gap-2">
                <button onClick={() => setItems((c) => [...c].reverse())} className="flex-1 rounded-lg border border-slate-200 py-2 font-medium hover:bg-slate-50">Inverter ordem</button>
                <button onClick={() => blankAfter(items.length - 1)} className="flex-1 rounded-lg border border-slate-200 py-2 font-medium hover:bg-slate-50">+ Em branco</button>
              </div>
            )}
            <button
              onClick={() => setItems(files.flatMap((f) => [...Array(f.pageCount).keys()].map((i) => ({ key: key(), file: f.id, index: i, rotate: 0 }))))}
              className="mt-2 w-full rounded-lg py-2 font-medium text-slate-500 hover:bg-slate-50"
            >
              Desfazer tudo
            </button>
          </Section>
          <p className="text-slate-600">{plural(items.length, "página", "páginas")} no resultado</p>
        </>
      }
      run={async () => {
        const refs: PageRef[] = items.map((it) => ("blank" in it ? { kind: "blank", width: it.rotate % 180 ? it.h : it.w, height: it.rotate % 180 ? it.w : it.h } : { kind: "page", src: it.file, index: it.index, rotate: it.rotate }));
        const bytes = await buildPdf(refs, new Map(files.map((f) => [f.id, f.bytes])));
        return { files: [{ name: `${fileName}_${rotateOnly ? "girado" : "organizado"}.pdf`, data: bytes }], zipName: fileName };
      }}
    />
  );
}

function Btn({ title, onClick, children, danger }: { title: string; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      title={title}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`grid h-7 w-7 place-items-center rounded-md bg-white text-sm shadow ring-1 ring-slate-200 ${danger ? "text-red-600 hover:bg-red-50" : "text-slate-700 hover:bg-slate-50"}`}
    >
      {children}
    </button>
  );
}
