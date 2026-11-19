import { Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import type { Scope } from "@el/shared";
import { useData } from "../lib/data";
import { liveScopes } from "../lib/model";
import { Button, Select, useModalFormId } from "./ui";

export function useFormState<T extends object>(initial: T) {
  const [values, setValues] = useState<T>(initial);
  const set = <K extends keyof T>(k: K, v: T[K]) => setValues((x) => ({ ...x, [k]: v }));
  /** Functional append – safe for repeated dictation results arriving before a re-render. */
  const append = (k: keyof T, text: string) => setValues((x) => ({ ...x, [k]: appendText(x[k] as string, text) }));
  return [values, set, setValues, append] as const;
}

export const appendText = (prev: string | null | undefined, text: string) => (prev ? `${prev} ${text}` : text);

/** Empty strings from inputs are stored as null. */
export const nn = (v: string | null | undefined) => (v == null || v.trim() === "" ? null : v);

export function ScopeSelect({ value, onChange, sitesOnly, extra }: { value: string; onChange: (id: string) => void; sitesOnly?: boolean; extra?: Scope[] }) {
  const d = useData();
  const options = [...liveScopes(d), ...(extra ?? [])].filter((s, i, arr) => arr.findIndex((x) => x.id === s.id) === i).filter((s) => !sitesOnly || s.kind === "site");
  const current = d.scopes.find((s) => s.id === value);
  if (current && !options.includes(current)) options.push(current);
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 z-10 size-3 -translate-y-1/2 rounded-full" style={{ background: current?.color ?? "transparent" }} aria-hidden />
      <Select value={value} onChange={(e) => onChange(e.target.value)} className="pl-9">
        {!current && <option value="">— wybierz —</option>}
        {options.map((s) => (
          <option key={s.id} value={s.id}>
            {s.kind === "office" ? (s.name.toLowerCase() === "biuro" ? "Biuro" : `Biuro – ${s.name}`) : s.name}
          </option>
        ))}
      </Select>
    </div>
  );
}

export function ToggleRow({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label className="flex min-h-tap-lg cursor-pointer items-start gap-3 rounded-control border border-line bg-surface-2 px-3.5 py-3 hover:border-line-strong has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-info outline-none" />
      <span className="flex flex-col gap-0.5">
        <span className="text-base font-medium">{label}</span>
        {hint && <span className="text-sm text-muted">{hint}</span>}
      </span>
    </label>
  );
}

/** Save stays enabled: an invalid submit shows the error next to the field instead of a silently disabled button. */
export function FormFooter({ onCancel, onDelete, deleteLabel = "Usuń", saveLabel = "Zapisz", disabled, children }: { onCancel: () => void; onDelete?: () => void; deleteLabel?: string; saveLabel?: string; disabled?: boolean; children?: React.ReactNode }) {
  const formId = useModalFormId();
  return (
    <>
      {onDelete && (
        <Button
          variant="danger"
          icon={<Trash2 size={18} aria-hidden />}
          className="mr-auto"
          onClick={() => {
            if (confirm("Na pewno usunąć?")) onDelete();
          }}
        >
          {deleteLabel}
        </Button>
      )}
      {children}
      <Button variant="ghost" onClick={onCancel}>
        Anuluj
      </Button>
      <Button variant="primary" type="submit" form={formId} disabled={disabled}>
        {saveLabel}
      </Button>
    </>
  );
}

/** Calls onSubmit, then moves focus to the first field the form marked invalid (Field `error`). */
export function FormBody({ onSubmit, children }: { onSubmit: () => void; children: React.ReactNode }) {
  const formId = useModalFormId();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form
      ref={ref}
      id={formId}
      noValidate
      className="flex flex-col gap-5"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
        requestAnimationFrame(() => ref.current?.querySelector<HTMLElement>("[data-invalid] input, [data-invalid] select, [data-invalid] textarea")?.focus());
      }}
    >
      {children}
    </form>
  );
}

export const Row = ({ children }: { children: React.ReactNode }) => <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-4">{children}</div>;

/** `tried` turns true on the first submit attempt, so field errors appear only after the user tries to save. */
export function useTried() {
  const [tried, setTried] = useState(false);
  return [tried, () => setTried(true)] as const;
}
