import clsx from "clsx";
import type { Scope } from "@el/shared";

/** Multi-select scope filter. `hidden` holds the ids the user switched off. */
export function ScopeFilter({ scopes, hidden, onChange }: { scopes: Scope[]; hidden: string[]; onChange: (hidden: string[]) => void }) {
  const allOn = hidden.length === 0;
  return (
    <div className="scrollbar-none -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      <button onClick={() => onChange(allOn ? scopes.map((s) => s.id) : [])} className={clsx("h-9 shrink-0 rounded-full px-3.5 text-sm font-medium", allOn ? "bg-fg text-bg" : "bg-surface-2 text-muted")}>
        {allOn ? "Wszystko" : "Pokaż wszystko"}
      </button>
      {scopes.map((s) => {
        const on = !hidden.includes(s.id);
        return (
          <button
            key={s.id}
            onClick={() => onChange(on ? [...hidden, s.id] : hidden.filter((x) => x !== s.id))}
            onDoubleClick={() => onChange(scopes.filter((x) => x.id !== s.id).map((x) => x.id))}
            className={clsx("inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition", on ? "border-transparent text-black" : "border-line bg-transparent text-muted")}
            style={on ? { background: s.color } : undefined}
            title="Kliknij, by ukryć/pokazać. Dwuklik – tylko ta."
          >
            {!on && <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />}
            {s.kind === "office" ? "Biuro" : s.name}
          </button>
        );
      })}
    </div>
  );
}
