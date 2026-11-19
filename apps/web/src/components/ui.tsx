import clsx from "clsx";
import { ChevronDown, Mic, MicOff, Pencil, Plus, X } from "lucide-react";
import { createContext, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router";
import { palette, type Scope } from "@el/shared";
import { dueInfo, type DueTone } from "../lib/dates";

/** Auto-focus only where it helps: precise pointer + hover (desktop). On phones it would pop the keyboard over the sheet. */
export const autoFocusDesktop = typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const prefersReducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";
type BtnSize = "sm" | "md";

/** Shared button look — also used to style <a>/<Link> that act as buttons. */
export function buttonClass({ variant = "secondary", size = "md", className }: { variant?: BtnVariant; size?: BtnSize; className?: string } = {}) {
  return clsx(
    "inline-flex shrink-0 select-none items-center justify-center gap-2 rounded-control font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50",
    size === "sm" ? "min-h-tap px-3.5 text-sm" : "min-h-tap-lg px-4 text-base",
    variant === "primary" && "bg-accent text-on-accent hover:bg-accent/85",
    variant === "secondary" && "border border-line bg-surface text-fg hover:border-line-strong hover:bg-surface-2",
    variant === "ghost" && "text-fg hover:bg-surface-3",
    variant === "danger" && "border border-danger/40 bg-danger/10 text-danger hover:bg-danger/15",
    className,
  );
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  busy,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: BtnSize; icon?: ReactNode; busy?: boolean }) {
  return (
    <button type="button" aria-busy={busy || undefined} {...rest} className={buttonClass({ variant, size, className })}>
      {busy ? <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden /> : icon}
      {children}
    </button>
  );
}

const iconBtnCls = "inline-flex size-tap shrink-0 items-center justify-center rounded-control text-muted transition-[background-color,color,transform] duration-150 hover:bg-surface-3 hover:text-fg active:scale-95 disabled:opacity-40";

export function IconButton({ className, label, children, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} className={clsx(iconBtnCls, className)}>
      {children}
    </button>
  );
}

export const iconButtonClass = (className?: string) => clsx(iconBtnCls, className);

export const EditButton = (props: ButtonHTMLAttributes<HTMLButtonElement> & { label?: string }) => (
  <IconButton label={props.label ?? "Edytuj"} {...props}>
    <Pencil size={18} aria-hidden />
  </IconButton>
);

/** Label wraps its control (whole label is the hit target). `error` renders right under the field and marks it invalid. */
export function Field({ label, hint, error, children, className }: { label: string; hint?: ReactNode; error?: string | false; children: ReactNode; className?: string }) {
  return (
    <label className={clsx("flex min-w-0 flex-col gap-1.5", className)} data-invalid={error ? "" : undefined}>
      <span className="text-sm font-semibold text-fg">{label}</span>
      {children}
      {hint && !error && <span className="text-sm text-muted">{hint}</span>}
      <span aria-live="polite" className={error ? "text-sm font-medium text-danger" : "sr-only"}>
        {error || ""}
      </span>
    </label>
  );
}

const inputCls =
  "w-full min-h-tap-lg rounded-control border border-line-strong bg-surface px-3.5 py-2.5 text-base text-fg transition-[border-color] duration-150 hover:border-fg/60 focus:border-ring [[data-invalid]_&]:border-danger disabled:opacity-50";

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
  <span className="relative block min-w-0 flex-1">
    <select {...rest} className={clsx(inputCls, "appearance-none truncate pr-10", className)}>
      {children}
    </select>
    <ChevronDown size={18} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
  </span>
);

/** Round check: 26px visual inside a 44px hit area. */
export function Checkbox({ checked, onChange, color, label, className }: { checked: boolean; onChange: (v: boolean) => void; color?: string; label?: string; className?: string }) {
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
      className={clsx("group/check -m-1.5 flex size-tap shrink-0 items-center justify-center rounded-full", className)}
    >
      <span
        className={clsx(
          "flex size-[1.625rem] items-center justify-center rounded-full border-2 transition-[background-color,border-color,transform] duration-150 group-active/check:scale-90",
          checked ? "border-transparent" : "border-line-strong group-hover/check:border-fg",
        )}
        style={checked ? { background: color ?? "var(--color-status-closed)" } : undefined}
      >
        {checked && (
          <svg viewBox="0 0 16 16" className="size-4 text-on-status" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden>
            <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </span>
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
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const id = ++modalSeq;
    openModals.push(id);
    const returnFocus = document.activeElement as HTMLElement | null;
    document.body.style.overflow = "hidden";
    // focus the dialog unless a field inside already took focus (autoFocus)
    requestAnimationFrame(() => {
      if (dialogRef.current && !dialogRef.current.contains(document.activeElement)) dialogRef.current.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (openModals[openModals.length - 1] !== id) return;
      if (e.key === "Escape") onCloseRef.current();
      if (e.key === "Tab" && dialogRef.current) {
        const els = dialogRef.current.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select,textarea,[tabindex]:not([tabindex="-1"])');
        if (!els.length) return;
        const first = els[0];
        const last = els[els.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      openModals = openModals.filter((x) => x !== id);
      if (!openModals.length) document.body.style.overflow = "";
      if (returnFocus?.isConnected) returnFocus.focus();
    };
  }, [open]);
  if (!open) return null;
  return createPortal(
    <ModalFormId.Provider value={formId}>
      <div className="no-print fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" onMouseDown={onClose}>
        <div className="absolute inset-0 bg-scrim backdrop-blur-[2px]" aria-hidden />
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          onMouseDown={(e) => e.stopPropagation()}
          className={clsx(
            "relative flex max-h-[calc(100dvh-env(safe-area-inset-top)-0.75rem)] w-full animate-sheet-in flex-col rounded-t-sheet border border-line bg-surface shadow-sheet outline-none sm:max-h-[90dvh] sm:rounded-sheet",
            wide ? "sm:max-w-3xl" : "sm:max-w-lg",
          )}
        >
          <div className="flex items-center gap-2 border-b border-line py-2 pl-5 pr-2">
            <h2 id={titleId} className="min-w-0 flex-1 text-xl font-bold">
              {title}
            </h2>
            <IconButton label="Zamknij" onClick={onClose}>
              <X size={22} aria-hidden />
            </IconButton>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">{children}</div>
          {footer && <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
        </div>
      </div>
    </ModalFormId.Provider>,
    document.body,
  );
}

const cardCls = "rounded-card border border-line bg-surface shadow-raise";
const cardInteractive = "block w-full cursor-pointer text-left transition-[background-color,border-color] duration-150 hover:border-line-strong hover:bg-surface-2";

/** Static card; with `onClick` it renders a real <button>, with `to` a <Link>. */
export function Card({ className, children, onClick, to, style, label }: { className?: string; children: ReactNode; onClick?: () => void; to?: string; style?: React.CSSProperties; label?: string }) {
  if (to)
    return (
      <Link to={to} onClick={onClick} style={style} aria-label={label} className={clsx(cardCls, cardInteractive, className)}>
        {children}
      </Link>
    );
  if (onClick)
    return (
      <button type="button" onClick={onClick} style={style} aria-label={label} className={clsx(cardCls, cardInteractive, className)}>
        {children}
      </button>
    );
  return (
    <div style={style} className={clsx(cardCls, className)}>
      {children}
    </div>
  );
}

const toneCls: Record<DueTone | "ok" | "info", string> = {
  none: "bg-surface-3 text-muted",
  neutral: "bg-surface-3 text-fg",
  warn: "bg-status-check text-on-status",
  danger: "bg-status-fix text-on-status",
  done: "bg-surface-3 text-muted line-through",
  ok: "bg-status-closed text-on-status",
  info: "bg-status-info text-on-status",
};

export function Badge({ tone = "neutral", children, className }: { tone?: keyof typeof toneCls; children: ReactNode; className?: string }) {
  return <span className={clsx("inline-flex items-center gap-1 whitespace-nowrap rounded-tag px-2 py-0.5 text-xs font-semibold", toneCls[tone], className)}>{children}</span>;
}

/** Deadline label: plain muted text when nothing is urgent, a coloured pill only for "soon" (amber) and "overdue" (red). */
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

/** Scope label: colour dot on a light tint of the scope colour, text always in `fg` so any user colour stays readable. */
export function ScopeTag({ scope, variant = "label", className }: { scope?: Scope; variant?: "label" | "chip" | "dot"; className?: string }) {
  if (!scope) return null;
  const name = scope.kind === "office" ? "Biuro" : scope.name;
  if (variant === "dot") return <span className={clsx("inline-block size-2.5 shrink-0 rounded-full", className)} style={{ background: scope.color }} aria-hidden />;
  return (
    <span
      className={clsx(
        "inline-flex min-w-0 items-center gap-1.5 rounded-tag font-semibold text-fg",
        variant === "chip" ? "max-w-full px-2.5 py-1 text-sm" : "max-w-[11rem] px-1.5 py-px text-xs sm:max-w-[16rem]",
        className,
      )}
      style={{ background: `color-mix(in srgb, ${scope.color} 18%, transparent)` }}
      title={scope.name}
    >
      <span className="size-2 shrink-0 rounded-full" style={{ background: scope.color }} aria-hidden />
      <span className="truncate">{name}</span>
    </span>
  );
}

/**
 * Compact, tappable list row used everywhere (tasks, defects, waiting, invoices, agenda).
 * The title is the real <button>/<Link>; its ::after stretches over the row so the whole row is tappable,
 * while `leading`/`trailing` controls sit above it (no nested interactive elements).
 * `stripe` paints a narrow bar in the site's colour on the right edge.
 */
export function ListRow({
  title,
  meta,
  leading,
  trailing,
  stripe,
  onClick,
  to,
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
  to?: string;
  muted?: boolean;
  editHint?: boolean;
  className?: string;
}) {
  const interactive = !!(onClick || to);
  const stretch = "text-left outline-none after:absolute after:inset-0 after:content-['']";
  const titleCls = clsx("line-clamp-2 text-base font-medium leading-snug", muted && "text-muted");
  return (
    <div
      className={clsx(
        "group relative flex min-h-16 items-center gap-3 overflow-hidden rounded-card border border-line bg-surface py-2.5 pl-3 transition-[background-color,border-color] duration-150",
        stripe ? "pr-4" : "pr-3",
        interactive && "hover:border-line-strong hover:bg-surface-2 has-[>div>.row-action:focus-visible]:outline-2 has-[>div>.row-action:focus-visible]:outline-offset-2 has-[>div>.row-action:focus-visible]:outline-ring",
        muted && "bg-surface-2",
        className,
      )}
    >
      {leading && <div className="relative z-10 flex shrink-0 items-center">{leading}</div>}
      <div className="min-w-0 flex-1">
        {to ? (
          <Link to={to} onClick={onClick} className={clsx("row-action block", stretch, titleCls)}>
            {title}
          </Link>
        ) : onClick ? (
          <button type="button" onClick={onClick} className={clsx("row-action block w-full", stretch, titleCls)}>
            {title}
          </button>
        ) : (
          <div className={titleCls}>{title}</div>
        )}
        {meta && <div className="pointer-events-none mt-1 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted [&_a]:pointer-events-auto [&_button]:pointer-events-auto">{meta}</div>}
      </div>
      {trailing && <div className="relative z-10 flex shrink-0 items-center">{trailing}</div>}
      {interactive && editHint && <Pencil size={16} className="shrink-0 text-muted" aria-hidden />}
      {stripe && <span className="absolute inset-y-0 right-0 w-1.5" style={{ background: stripe }} aria-hidden />}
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
        <button type="button" aria-expanded={all} className={buttonClass({ variant: "ghost", size: "sm", className: "self-start" })} onClick={() => setAll(!all)}>
          {all ? "Pokaż mniej" : `${label} (${items.length})`}
        </button>
      )}
    </>
  );
}

/** Small disclosure toggle ("Wykonane (3)") with a 44px hit area. */
export function DisclosureButton({ open, onToggle, children }: { open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-expanded={open} onClick={onToggle} className="-ml-1 inline-flex min-h-tap items-center gap-1.5 self-start rounded-control px-1 text-sm font-semibold text-muted hover:text-fg">
      <ChevronDown size={18} className={clsx("transition-transform duration-150", !open && "-rotate-90")} aria-hidden />
      {children}
    </button>
  );
}

export function EmptyState({ children, action, icon }: { children: ReactNode; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-line-strong px-5 py-8 text-center text-base text-muted">
      {icon && <span className="text-muted [&>svg]:size-7" aria-hidden>{icon}</span>}
      <div className="max-w-sm text-pretty">{children}</div>
      {action}
    </div>
  );
}

export function Section({ title, actions, children, className }: { title: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("flex flex-col gap-2.5", className)}>
      <div className="flex min-h-tap flex-wrap items-center gap-x-2 gap-y-1">
        <h2 className="min-w-0 flex-1 text-lg font-bold leading-tight">{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  );
}

export function Chips<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; label?: string }) {
  const activeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const el = activeRef.current;
    const box = el?.parentElement;
    if (el && box) box.scrollTo({ left: el.offsetLeft - box.clientWidth / 2 + el.clientWidth / 2, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }, [value]);
  return (
    <div role="group" aria-label={label} className="scrollbar-none relative -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map((o) => (
        <button
          key={o.value}
          ref={value === o.value ? activeRef : undefined}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            "min-h-tap shrink-0 whitespace-nowrap rounded-full border px-4 text-sm font-semibold transition-[background-color,border-color,color] duration-150",
            value === o.value ? "border-fg bg-fg text-bg" : "border-line bg-surface text-fg hover:border-line-strong",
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
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Kolor">
      {palette.map((c, i) => (
        <button
          key={c}
          type="button"
          aria-label={`Kolor ${i + 1}`}
          aria-pressed={value === c}
          onClick={() => onChange(c)}
          className={clsx("size-tap rounded-full transition-transform duration-150", value === c ? "ring-2 ring-fg ring-offset-2 ring-offset-surface" : "hover:scale-105")}
          style={{ background: c }}
        />
      ))}
      <label className="relative flex size-tap cursor-pointer items-center justify-center overflow-hidden rounded-full border-2 border-dashed border-line-strong text-muted has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring" title="Własny kolor">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label="Własny kolor" className="absolute inset-0 size-full cursor-pointer opacity-0" />
        <Plus size={18} aria-hidden />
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
    <div className="flex flex-wrap items-start gap-x-3 gap-y-3">
      {color && <span className="mt-1.5 h-8 w-1.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />}
      <div className="min-w-0 flex-1">
        <h1 className="text-3xl font-extrabold leading-none tracking-tight sm:text-4xl">{title}</h1>
        {subtitle && <div className="mt-2 text-base text-muted">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
