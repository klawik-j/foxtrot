import clsx from "clsx";
import { Mic, MicOff, Pencil, X } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { palette, type Scope } from "@el/shared";
import { dueInfo, type DueTone } from "../lib/dates";

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "sm" | "md"; icon?: ReactNode }) {
  return (
    <button
      type="button"
      {...rest}
      className={clsx(
        "inline-flex items-center justify-center gap-1.5 rounded-xl font-medium transition active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none select-none",
        size === "sm" ? "h-9 px-3 text-sm" : "h-11 px-4 text-[15px]",
        variant === "primary" && "bg-accent text-black hover:bg-yellow-300",
        variant === "secondary" && "bg-surface-2 text-fg hover:bg-surface-3 border border-line",
        variant === "ghost" && "text-muted hover:text-fg hover:bg-surface-2",
        variant === "danger" && "bg-red-500/15 text-red-300 hover:bg-red-500/25 border border-red-500/30",
        className,
      )}
    >
      {icon}
      {children}
    </button>
  );
}

export function IconButton({ className, label, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={clsx("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted transition hover:bg-surface-3 hover:text-fg active:scale-95", className)}
    >
      {children}
    </button>
  );
}

export const EditButton = (props: ButtonHTMLAttributes<HTMLButtonElement> & { label?: string }) => (
  <IconButton label={props.label ?? "Edytuj"} {...props}>
    <Pencil size={16} />
  </IconButton>
);

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={clsx("flex flex-col gap-1.5", className)}>
      <span className="text-xs font-medium uppercase tracking-wide text-muted">{label}</span>
      {children}
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

const inputCls =
  "w-full rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-fg placeholder:text-muted/60 outline-none focus:border-accent/70 focus:ring-2 focus:ring-accent/20";

export const Input = ({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) => <input {...rest} className={clsx(inputCls, className)} />;

export function Textarea({ className, autoGrow = true, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { autoGrow?: boolean }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !autoGrow) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 600)}px`;
  }, [rest.value, autoGrow]);
  return <textarea ref={ref} rows={3} {...rest} className={clsx(inputCls, "resize-y leading-relaxed", className)} />;
}

export const Select = ({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) => (
  <select {...rest} className={clsx(inputCls, "appearance-none bg-[length:16px] pr-8", className)}>
    {children}
  </select>
);

export function Checkbox({ checked, onChange, color, label }: { checked: boolean; onChange: (v: boolean) => void; color?: string; label?: string }) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={label ?? "Zaznacz"}
      onClick={(e) => {
        e.stopPropagation();
        onChange(!checked);
      }}
      className={clsx(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition active:scale-90",
        checked ? "border-transparent" : "border-muted/60 hover:border-fg",
      )}
      style={checked ? { background: color ?? "var(--color-ok)" } : undefined}
    >
      {checked && (
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-black" fill="none" stroke="currentColor" strokeWidth={2.5}>
          <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

/** Unique id per modal so a form's submit button (rendered in the footer) targets its own form, even with stacked modals. */
const ModalFormId = createContext("entity-form");
export const useModalFormId = () => useContext(ModalFormId);

let modalSeq = 0;
let openModals: number[] = [];

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
}) {
  const formId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const id = ++modalSeq;
    openModals.push(id);
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      // only the top-most modal reacts to Escape
      if (e.key === "Escape" && openModals[openModals.length - 1] === id) onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      openModals = openModals.filter((x) => x !== id);
      if (!openModals.length) document.body.style.overflow = "";
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <ModalFormId.Provider value={formId}>
    <div className="no-print fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-4" onMouseDown={onClose}>
      <div className="absolute inset-0 bg-black/60 backdrop-blur-[2px]" />
      <div
        role="dialog"
        onMouseDown={(e) => e.stopPropagation()}
        className={clsx(
          "relative flex max-h-[92dvh] w-full flex-col rounded-t-3xl border border-line bg-surface shadow-2xl sm:rounded-3xl",
          wide ? "sm:max-w-3xl" : "sm:max-w-lg",
        )}
      >
        <div className="flex items-center gap-3 border-b border-line px-5 py-3.5">
          <h2 className="flex-1 text-lg font-semibold">{title}</h2>
          <IconButton label="Zamknij" onClick={onClose}>
            <X size={20} />
          </IconButton>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
    </ModalFormId.Provider>,
    document.body,
  );
}

export function Card({ className, children, onClick, style }: { className?: string; children: ReactNode; onClick?: () => void; style?: React.CSSProperties }) {
  return (
    <div
      onClick={onClick}
      style={style}
      className={clsx("rounded-2xl border border-line bg-surface", onClick && "cursor-pointer transition hover:border-surface-3 hover:bg-surface-2/60", className)}
    >
      {children}
    </div>
  );
}

const toneCls: Record<DueTone | "ok" | "info", string> = {
  none: "bg-surface-3 text-muted",
  neutral: "bg-surface-3 text-fg/80",
  warn: "bg-orange-500/20 text-orange-300 ring-1 ring-orange-500/40",
  danger: "bg-red-500/20 text-red-300 ring-1 ring-red-500/40",
  done: "bg-surface-3 text-muted line-through",
  ok: "bg-green-500/15 text-green-300",
  info: "bg-sky-500/15 text-sky-300",
};

export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof toneCls; children: ReactNode; className?: string }) {
  return <span className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium", toneCls[tone], className)}>{children}</span>;
}

/** Deadline label: plain muted text when nothing is urgent, a colored pill only for "soon" (orange) and "overdue" (red). */
export function DueBadge({ date, done, prefix, hideEmpty }: { date?: string | null; done?: boolean | null; prefix?: string; hideEmpty?: boolean }) {
  const info = dueInfo(date, done);
  if (info.tone === "none" && hideEmpty) return null;
  if (info.tone === "warn" || info.tone === "danger")
    return (
      <Badge tone={info.tone}>
        {prefix}
        {info.label}
      </Badge>
    );
  return (
    <span className="whitespace-nowrap">
      {prefix}
      {info.label}
    </span>
  );
}

export function ScopeTag({ scope, variant = "label", className }: { scope?: Scope; variant?: "label" | "chip" | "dot"; className?: string }) {
  if (!scope) return null;
  const name = scope.kind === "office" ? "Biuro" : scope.name;
  if (variant === "dot") return <span className={clsx("inline-block h-2.5 w-2.5 shrink-0 rounded-full", className)} style={{ background: scope.color }} />;
  if (variant === "chip")
    return (
      <span className={clsx("inline-flex max-w-full items-center rounded-lg px-2.5 py-1 text-sm font-semibold text-black/85", className)} style={{ background: scope.color }}>
        <span className="truncate">{name}</span>
      </span>
    );
  return (
    <span
      className={clsx("inline-flex min-w-0 max-w-[9.5rem] items-center rounded px-1.5 sm:max-w-[14rem] py-px text-[11px] font-semibold leading-4 text-black/85", className)}
      style={{ background: scope.color }}
      title={scope.name}
    >
      <span className="truncate">{name}</span>
    </span>
  );
}

/**
 * Compact, tappable list row used everywhere (tasks, defects, waiting, invoices, agenda).
 * `stripe` paints a narrow bar in the site's color on the right edge.
 */
export function ListRow({
  title,
  meta,
  leading,
  trailing,
  stripe,
  onClick,
  muted,
  editHint = true,
  className,
}: {
  title: ReactNode;
  meta?: ReactNode;
  leading?: ReactNode;
  trailing?: ReactNode;
  stripe?: string;
  onClick?: () => void;
  muted?: boolean;
  editHint?: boolean;
  className?: string;
}) {
  return (
    <div
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={onClick ? (e) => e.key === "Enter" && e.target === e.currentTarget && onClick() : undefined}
      className={clsx(
        "group relative flex min-h-14 items-center gap-3 overflow-hidden rounded-xl border border-line bg-surface py-2.5 pl-3 transition",
        stripe ? "pr-4" : "pr-3",
        onClick && "cursor-pointer hover:bg-surface-2/70",
        muted && "opacity-55",
        className,
      )}
    >
      {leading}
      <div className="min-w-0 flex-1">
        <div className="line-clamp-2 text-[15px] font-medium leading-snug">{title}</div>
        {meta && <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">{meta}</div>}
      </div>
      {trailing}
      {onClick && editHint && <Pencil size={14} className="shrink-0 text-muted/50 transition [@media(hover:hover)]:opacity-0 group-hover:opacity-100" aria-hidden />}
      {stripe && <span className="absolute inset-y-0 right-0 w-1.5" style={{ background: stripe }} />}
    </div>
  );
}

/** Shows the first `limit` children with a "show more" toggle. */
export function ShowMore({ items, limit = 5, label = "Pokaż wszystkie" }: { items: ReactNode[]; limit?: number; label?: string }) {
  const [all, setAll] = useState(false);
  const visible = all ? items : items.slice(0, limit);
  return (
    <>
      {visible}
      {items.length > limit && (
        <button className="self-start px-1 text-sm font-medium text-muted hover:text-fg" onClick={() => setAll(!all)}>
          {all ? "Pokaż mniej" : `${label} (${items.length})`}
        </button>
      )}
    </>
  );
}

export function EmptyState({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line px-4 py-8 text-center text-sm text-muted">
      <div>{children}</div>
      {action}
    </div>
  );
}

export function Section({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("flex flex-col gap-2", className)}>
      <div className="flex min-h-8 items-center gap-2">
        <h3 className="flex-1 text-xs font-semibold uppercase tracking-wider text-muted">{title}</h3>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Chips<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = activeRef.current;
    const box = el?.parentElement;
    if (el && box) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [value]);
  return (
    <div className="scrollbar-none relative -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
      {options.map((o) => (
        <button
          key={o.value}
          ref={value === o.value ? activeRef : undefined}
          type="button"
          onClick={() => onChange(o.value)}
          className={clsx(
            "h-9 shrink-0 whitespace-nowrap rounded-full px-3.5 text-sm font-medium transition",
            value === o.value ? "bg-fg text-bg" : "bg-surface-2 text-muted hover:text-fg",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {palette.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={c}
          onClick={() => onChange(c)}
          className={clsx("h-9 w-9 rounded-full transition", value === c ? "ring-2 ring-fg ring-offset-2 ring-offset-surface" : "hover:scale-110")}
          style={{ background: c }}
        />
      ))}
      <label className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border border-dashed border-muted" title="Własny kolor">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
        <span className="flex h-full items-center justify-center text-xs text-muted">+</span>
      </label>
    </div>
  );
}

type SpeechRec = { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; onresult: (e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void; onend: () => void; onerror: () => void };

/** Optional dictation via Web Speech API; the iOS keyboard microphone works everywhere regardless. */
export function DictateButton({ onText }: { onText: (text: string) => void }) {
  const Ctor = (window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec }).SpeechRecognition ??
    (window as unknown as { webkitSpeechRecognition?: new () => SpeechRec }).webkitSpeechRecognition;
  const [active, setActive] = useState(false);
  const rec = useRef<SpeechRec | null>(null);
  const onTextRef = useRef(onText);
  onTextRef.current = onText;
  if (!Ctor) return null;
  const toggle = () => {
    if (active) {
      rec.current?.stop();
      return;
    }
    const r = new Ctor();
    r.lang = "pl-PL";
    r.continuous = true;
    r.interimResults = false;
    r.onresult = (e) => {
      for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) onTextRef.current(e.results[i][0].transcript.trim());
    };
    r.onend = () => setActive(false);
    r.onerror = () => setActive(false);
    rec.current = r;
    r.start();
    setActive(true);
  };
  return (
    <Button size="sm" variant={active ? "danger" : "ghost"} icon={active ? <MicOff size={16} /> : <Mic size={16} />} onClick={toggle}>
      {active ? "Zatrzymaj" : "Dyktuj"}
    </Button>
  );
}

export function PageTitle({ title, subtitle, actions, color }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; color?: string }) {
  return (
    <div className="flex flex-wrap items-start gap-3">
      {color && <span className="mt-1.5 h-7 w-1.5 shrink-0 rounded-full" style={{ background: color }} />}
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-bold leading-tight tracking-tight sm:text-3xl">{title}</h1>
        {subtitle && <div className="mt-1 text-sm text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
