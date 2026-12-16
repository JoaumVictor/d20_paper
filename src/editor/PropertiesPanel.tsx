import { useEditor } from "./context";
import type { EditorObject, FontFamily, Style } from "./types";
import { Icons } from "./icons";
import { uid } from "../lib/geometry";
import { moveObject } from "./objects";

const COLORS = ["#111827", "#ffffff", "#ef4444", "#f97316", "#eab308", "#22c55e", "#0ea5e9", "#6366f1", "#a855f7", "#ec4899"];
const HIGHLIGHTS = ["#fde047", "#86efac", "#7dd3fc", "#f9a8d4", "#fdba74"];

const TOOL_LABEL: Record<string, string> = {
  select: "Selecionar",
  edittext: "Editar texto",
  text: "Texto",
  draw: "Desenho livre",
  highlight: "Marca-texto",
  whiteout: "Corretivo",
  rect: "Retângulo",
  ellipse: "Elipse",
  line: "Linha",
  arrow: "Seta",
  image: "Imagem",
  signature: "Assinatura",
};
const OBJ_LABEL: Record<EditorObject["type"], string> = {
  text: "Texto",
  draw: "Desenho",
  highlight: "Marca-texto",
  whiteout: "Corretivo",
  rect: "Retângulo",
  ellipse: "Elipse",
  line: "Linha",
  arrow: "Seta",
  image: "Imagem",
};

const HINT: Record<string, string> = {
  select: "Clique num item para selecionar. Arraste para mover, use as alças para redimensionar. Duplo clique edita texto.",
  edittext: "Os textos do PDF ficam destacados. Clique em um para reescrever — o original é coberto e o novo texto entra no lugar.",
  text: "Clique em qualquer lugar da página para escrever.",
  draw: "Desenhe à mão livre arrastando sobre a página.",
  highlight: "Arraste sobre o trecho que quer destacar.",
  whiteout: "Arraste para cobrir (apagar) uma área da página.",
  rect: "Arraste para desenhar. Shift mantém quadrado.",
  ellipse: "Arraste para desenhar. Shift mantém círculo.",
  line: "Arraste para desenhar. Shift trava em 45°.",
  arrow: "Arraste para desenhar. Shift trava em 45°.",
  image: "Clique na página onde a imagem deve entrar.",
  signature: "Crie sua assinatura e clique na página para posicioná-la. Depois, arraste e redimensione à vontade.",
};

export function PropertiesPanel({ setStyle }: { setStyle: (s: Partial<Style>) => void }) {
  const ed = useEditor();
  const { h, style, tool } = ed;
  const sel = h.state.objects.find((o) => o.id === ed.selectedId) ?? null;
  const shownTool = tool === "image" && ed.pendingImage?.signature ? "signature" : tool;

  /** altera estilo padrão e, se houver seleção, o objeto selecionado */
  const change = (patch: Partial<Style>, objPatch: (o: EditorObject) => Partial<EditorObject> | null) => {
    setStyle(patch);
    if (!sel) return;
    const p = objPatch(sel);
    if (!p) return;
    const apply = (s: typeof h.state) => ({ ...s, objects: s.objects.map((o) => (o.id === sel.id ? ({ ...o, ...p } as EditorObject) : o)) });
    if (ed.editingId === sel.id) h.update(apply);
    else h.commit(apply);
  };

  const kind = sel?.type ?? toolKind(tool);
  const showText = kind === "text" || kind === "edittext";
  const showStroke = ["draw", "rect", "ellipse", "line", "arrow"].includes(kind);
  const showFill = kind === "rect" || kind === "ellipse";
  const showColor = showText || showStroke;
  const showHighlight = kind === "highlight";
  const showOpacity = sel ? !["whiteout"].includes(sel.type) : ["draw", "rect", "ellipse", "line", "arrow", "highlight"].includes(kind);

  const cur = {
    color: sel && "color" in sel && sel.type === "text" ? sel.color : sel && "stroke" in sel && sel.stroke ? sel.stroke : style.color,
    fill: sel && "fill" in sel ? sel.fill : style.fill,
    strokeWidth: sel && "strokeWidth" in sel ? sel.strokeWidth : style.strokeWidth,
    fontSize: sel?.type === "text" ? sel.fontSize : style.fontSize,
    font: sel?.type === "text" ? sel.font : style.font,
    bold: sel?.type === "text" ? sel.bold : style.bold,
    italic: sel?.type === "text" ? sel.italic : style.italic,
    opacity: sel ? sel.opacity : kind === "highlight" ? 0.45 : style.opacity,
    highlight: sel?.type === "highlight" ? sel.color : style.highlight,
  };

  const remove = () => {
    if (!sel) return;
    h.commit((s) => ({ ...s, objects: s.objects.filter((o) => o.id !== sel.id) }));
    ed.setSelectedId(null);
  };
  const duplicate = () => {
    if (!sel) return;
    const copy = { ...moveObject(sel, 12, 12), id: uid() };
    h.commit((s) => ({ ...s, objects: [...s.objects, copy] }));
    ed.setSelectedId(copy.id);
  };
  const reorder = (front: boolean) => {
    if (!sel) return;
    h.commit((s) => {
      const rest = s.objects.filter((o) => o.id !== sel.id);
      return { ...s, objects: front ? [...rest, sel] : [sel, ...rest] };
    });
  };

  return (
    <div className="flex flex-col gap-5 p-4 text-sm">
      <div>
        <div className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{sel ? "Selecionado" : "Ferramenta"}</div>
        <div className="mt-0.5 text-base font-semibold text-slate-800">{sel ? OBJ_LABEL[sel.type] : TOOL_LABEL[shownTool]}</div>
        {!sel && <p className="mt-1.5 leading-relaxed text-slate-500">{HINT[shownTool]}</p>}
      </div>

      {showText && (
        <Field label="Fonte">
          <div className="flex gap-1.5">
            <select
              value={cur.font}
              onChange={(e) => change({ font: e.target.value as FontFamily }, (o) => (o.type === "text" ? { font: e.target.value as FontFamily } : null))}
              className="input flex-1"
            >
              <option value="Helvetica">Helvetica / Arial</option>
              <option value="Times">Times</option>
              <option value="Courier">Courier</option>
            </select>
            <Toggle on={cur.bold} title="Negrito" onClick={() => change({ bold: !cur.bold }, (o) => (o.type === "text" ? { bold: !cur.bold } : null))}>
              <Icons.bold width={16} height={16} />
            </Toggle>
            <Toggle on={cur.italic} title="Itálico" onClick={() => change({ italic: !cur.italic }, (o) => (o.type === "text" ? { italic: !cur.italic } : null))}>
              <Icons.italic width={16} height={16} />
            </Toggle>
          </div>
        </Field>
      )}

      {showText && (
        <Field label={`Tamanho — ${Math.round(cur.fontSize * 10) / 10} pt`}>
          <input
            type="range"
            min={6}
            max={72}
            step={0.5}
            value={cur.fontSize}
            onChange={(e) => change({ fontSize: +e.target.value }, (o) => (o.type === "text" ? { fontSize: +e.target.value } : null))}
            className="w-full accent-[var(--color-brand)]"
          />
        </Field>
      )}

      {showColor && (
        <Field label={showText ? "Cor do texto" : "Cor da linha"}>
          <Swatches
            colors={COLORS}
            value={cur.color}
            onPick={(c) =>
              change({ color: c }, (o) => (o.type === "text" ? { color: c } : "stroke" in o ? ({ stroke: c } as Partial<EditorObject>) : null))
            }
          />
        </Field>
      )}

      {showFill && (
        <Field label="Preenchimento">
          <Swatches
            colors={COLORS}
            value={cur.fill}
            onPick={(c) => change({ fill: c }, (o) => ("fill" in o ? ({ fill: c } as Partial<EditorObject>) : null))}
            onNone={() => change({ fill: null }, (o) => ("fill" in o ? ({ fill: null } as Partial<EditorObject>) : null))}
          />
        </Field>
      )}

      {showHighlight && (
        <Field label="Cor do marca-texto">
          <Swatches colors={HIGHLIGHTS} value={cur.highlight} onPick={(c) => change({ highlight: c }, (o) => (o.type === "highlight" ? { color: c } : null))} />
        </Field>
      )}

      {showStroke && (
        <Field label={`Espessura — ${cur.strokeWidth} pt`}>
          <input
            type="range"
            min={0.5}
            max={20}
            step={0.5}
            value={cur.strokeWidth}
            onChange={(e) => change({ strokeWidth: +e.target.value }, (o) => ("strokeWidth" in o ? ({ strokeWidth: +e.target.value } as Partial<EditorObject>) : null))}
            className="w-full accent-[var(--color-brand)]"
          />
        </Field>
      )}

      {showOpacity && (
        <Field label={`Opacidade — ${Math.round(cur.opacity * 100)}%`}>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.05}
            value={cur.opacity}
            onChange={(e) => change(kind === "highlight" ? {} : { opacity: +e.target.value }, () => ({ opacity: +e.target.value }))}
            className="w-full accent-[var(--color-brand)]"
          />
        </Field>
      )}

      {sel?.type === "whiteout" && (
        <Field label="Cor do corretivo">
          <Swatches colors={["#ffffff", "#f8fafc", "#fef9c3", "#111827"]} value={sel.color} onPick={(c) => change({}, () => ({ color: c }))} />
        </Field>
      )}

      {sel && (
        <div className="grid grid-cols-2 gap-2 border-t border-slate-200 pt-4">
          <ActionBtn onClick={duplicate} icon={<Icons.copy width={16} height={16} />}>Duplicar</ActionBtn>
          <ActionBtn onClick={remove} icon={<Icons.trash width={16} height={16} />} danger>Excluir</ActionBtn>
          <ActionBtn onClick={() => reorder(true)} icon={<Icons.front width={16} height={16} />}>Trazer p/ frente</ActionBtn>
          <ActionBtn onClick={() => reorder(false)} icon={<Icons.back width={16} height={16} />}>Enviar p/ trás</ActionBtn>
        </div>
      )}
    </div>
  );
}

function toolKind(t: string) {
  return t === "select" || t === "image" || t === "signature" ? "none" : t;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-2">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function Toggle({ on, title, onClick, children }: { on: boolean; title: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      className={`grid h-9 w-9 place-items-center rounded-lg border transition ${on ? "border-[var(--color-brand)] bg-[var(--color-brand-soft)] text-[var(--color-brand)]" : "border-slate-200 text-slate-600 hover:bg-slate-50"}`}
    >
      {children}
    </button>
  );
}

function Swatches({ colors, value, onPick, onNone }: { colors: string[]; value: string | null; onPick: (c: string) => void; onNone?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {onNone && (
        <button
          type="button"
          title="Sem preenchimento"
          onClick={onNone}
          className={`relative h-7 w-7 overflow-hidden rounded-full border border-slate-300 bg-white ${value === null ? "ring-2 ring-[var(--color-brand)] ring-offset-2" : ""}`}
        >
          <span className="absolute top-1/2 left-[-4px] h-0.5 w-9 -rotate-45 bg-red-500" />
        </button>
      )}
      {colors.map((c) => (
        <button
          type="button"
          key={c}
          title={c}
          onClick={() => onPick(c)}
          className={`h-7 w-7 rounded-full border border-black/10 ${value?.toLowerCase() === c ? "ring-2 ring-[var(--color-brand)] ring-offset-2" : ""}`}
          style={{ background: c }}
        />
      ))}
      <label title="Outra cor" className="relative h-7 w-7 cursor-pointer overflow-hidden rounded-full border border-slate-300 bg-[conic-gradient(red,yellow,lime,cyan,blue,magenta,red)]">
        <input type="color" value={value ?? "#000000"} onChange={(e) => onPick(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
    </div>
  );
}

function ActionBtn({ onClick, icon, children, danger }: { onClick: () => void; icon: React.ReactNode; children: React.ReactNode; danger?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium transition hover:bg-slate-50 ${danger ? "text-red-600 hover:border-red-200 hover:bg-red-50" : "text-slate-700"}`}
    >
      {icon}
      {children}
    </button>
  );
}
