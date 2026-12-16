import type { Position } from "../lib/ops";

const ALL: Position[] = ["tl", "tc", "tr", "ml", "mc", "mr", "bl", "bc", "br"];

export function PositionPicker<T extends string>({ value, onChange, allowed = ALL as unknown as T[] }: { value: T; onChange: (p: T) => void; allowed?: T[] }) {
  return (
    <div className="grid w-28 grid-cols-3 gap-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2">
      {ALL.map((p) => {
        const ok = (allowed as string[]).includes(p);
        return (
          <button
            key={p}
            disabled={!ok}
            onClick={() => onChange(p as unknown as T)}
            className={`h-7 rounded transition ${!ok ? "invisible" : value === p ? "bg-[var(--color-brand)]" : "bg-white ring-1 ring-slate-200 hover:bg-[var(--color-brand-soft)]"}`}
          />
        );
      })}
    </div>
  );
}
