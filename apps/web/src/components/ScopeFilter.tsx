import clsx from "clsx";
import type { Scope } from "@el/shared";

/** Multi-select scope filter. `hidden` holds the ids the user switched off. */
export function ScopeFilter({ scopes, hidden, onChange }: { scopes: Scope[]; hidden: string[]; onChange: (hidden: string[]) => void }) {
  const allOn = hidden.length === 0;
  return (
    <div role="group" aria-label="Pokaż biuro i budowy" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
      <button
        type="button"
        aria-pressed={allOn}
        onClick={() => onChange(allOn ? scopes.map((s) => s.id) : [])}
        className={clsx("min-h-tap shrink-0 rounded-full border px-4 text-sm font-semibold", allOn ? "border-fg bg-fg text-bg" : "border-line bg-surface text-fg hover:border-line-strong")}
      >
        {allOn ? "Wszystko" : "Pokaż wszystko"}
      </button>
      {scopes.map((s) => {
        const on = !hidden.includes(s.id);
        return (
          <button
            key={s.id}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? [...hidden, s.id] : hidden.filter((x) => x !== s.id))}
            onDoubleClick={() => onChange(scopes.filter((x) => x.id !== s.id).map((x) => x.id))}
            className={clsx(
              "inline-flex min-h-tap shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-[background-color,border-color,color] duration-150",
              on ? "border-line-strong text-fg" : "border-dashed border-line bg-transparent text-muted line-through",
            )}
            style={on ? { background: `color-mix(in srgb, ${s.color} 20%, var(--color-surface))` } : undefined}
            title="Kliknij, by ukryć/pokazać. Dwuklik – tylko ta."
          >
            <span className="size-2.5 rounded-full" style={{ background: s.color }} aria-hidden />
            {s.kind === "office" ? "Biuro" : s.name}
          </button>
        );
      })}
    </div>
  );
}
