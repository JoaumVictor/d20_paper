import { useState, type ReactNode } from "react";

/** Grade com arrastar-e-soltar para reordenar (HTML5 DnD, sem dependências). */
export function SortableGrid<T>({
  items,
  getKey,
  render,
  onMove,
  itemWidth = 180,
}: {
  items: T[];
  getKey: (t: T) => string;
  render: (t: T, index: number) => ReactNode;
  onMove: (from: number, to: number) => void;
  itemWidth?: number;
}) {
  const [from, setFrom] = useState<number | null>(null);
  const [over, setOver] = useState<{ i: number; after: boolean } | null>(null);

  return (
    <div className="grid gap-5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${itemWidth}px, 1fr))` }}>
      {items.map((it, i) => (
        <div
          key={getKey(it)}
          draggable
          onDragStart={(e) => {
            setFrom(i);
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", String(i));
          }}
          onDragOver={(e) => {
            if (from === null) return;
            e.preventDefault();
            e.stopPropagation();
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            setOver({ i, after: e.clientX > r.left + r.width / 2 });
          }}
          onDrop={(e) => {
            if (from === null || !over) return;
            e.preventDefault();
            e.stopPropagation();
            let to = over.i + (over.after ? 1 : 0);
            if (to > from) to -= 1;
            if (to !== from) onMove(from, to);
            setFrom(null);
            setOver(null);
          }}
          onDragEnd={() => {
            setFrom(null);
            setOver(null);
          }}
          className={`relative ${from === i ? "opacity-40" : ""}`}
        >
          {over?.i === i && from !== null && from !== i && (
            <span className={`absolute top-2 bottom-2 z-10 w-1 rounded bg-[var(--color-brand)] ${over.after ? "-right-3" : "-left-3"}`} />
          )}
          {render(it, i)}
        </div>
      ))}
    </div>
  );
}

export function move<T>(arr: T[], from: number, to: number) {
  const a = [...arr];
  const [x] = a.splice(from, 1);
  a.splice(to, 0, x);
  return a;
}
