import clsx from "clsx";
import { CheckCircle2, Paperclip, Plus, Receipt, Repeat, Send } from "lucide-react";
import { useState } from "react";
import type { Invoice } from "@el/shared";
import { Badge, Button, DisclosureButton, DueBadge, ListRow, ScopeTag, Section } from "../components/ui";
import { useData, useMutate } from "../lib/data";
import { addDaysISO, daysUntil, fmtDate, money, today } from "../lib/dates";
import { invoiceOverdue } from "../lib/model";
import { useForms } from "./forms";

const sum = (list: Invoice[]) => list.reduce((s, i) => s + (i.amountGross ?? 0), 0);

export function InvoicesSection({ scopeId }: { scopeId: string }) {
  const d = useData();
  const forms = useForms();
  const [showPaid, setShowPaid] = useState(false);
  const all = d.invoices.filter((i) => i.scopeId === scopeId);
  const planned = all.filter((i) => i.status === "planned").sort((a, b) => (a.plannedDate ?? "9999").localeCompare(b.plannedDate ?? "9999"));
  const issued = all.filter((i) => i.status === "issued").sort((a, b) => (a.paymentDue ?? "9999").localeCompare(b.paymentDue ?? "9999"));
  const paid = all.filter((i) => i.status === "paid").sort((a, b) => (b.paidDate ?? "").localeCompare(a.paidDate ?? ""));
  const overdue = issued.filter(invoiceOverdue);

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-3 divide-x divide-line rounded-card border border-line bg-surface py-3 text-center shadow-raise">
        <Stat label="Do zapłaty" value={sum(issued)} className="text-warn" />
        <Stat label="Zaległe" value={sum(overdue)} className={overdue.length ? "text-danger" : "text-muted"} />
        <Stat label="Planowane" value={sum(planned)} />
      </div>

      <Section
        title={`Planowane (${planned.length})`}
        actions={
          <Button size="sm" variant="primary" icon={<Plus size={20} aria-hidden />} onClick={() => forms.open({ kind: "invoice", defaults: { scopeId } })}>
            Zaplanuj
          </Button>
        }
      >
        {planned.length === 0 ? <p className="text-base text-muted">Brak. Zaplanuj fakturę za nadzór – np. co miesiąc.</p> : planned.map((i) => <InvoiceRow key={i.id} invoice={i} />)}
      </Section>

      {issued.length > 0 && (
        <Section title={`Wystawione – czekają na zapłatę (${issued.length})`}>
          {issued.map((i) => (
            <InvoiceRow key={i.id} invoice={i} />
          ))}
        </Section>
      )}

      {paid.length > 0 && (
        <Section
          title={
            <DisclosureButton open={showPaid} onToggle={() => setShowPaid(!showPaid)}>
              <span className="text-lg font-bold text-fg">Opłacone ({paid.length})</span>
              <span className="tabular-nums">{money(sum(paid))}</span>
            </DisclosureButton>
          }
        >
          {showPaid && paid.map((i) => <InvoiceRow key={i.id} invoice={i} />)}
        </Section>
      )}
    </div>
  );
}

function Stat({ label, value, className }: { label: string; value: number; className?: string }) {
  return (
    <div className="px-2">
      <div className="text-sm font-medium text-muted">{label}</div>
      <div className={clsx("mt-0.5 text-base font-bold tabular-nums sm:text-lg", className)}>{money(value)}</div>
    </div>
  );
}

/** `highlight` marks the row as an invoice when it's listed among other kinds of items (e.g. tasks on the home page). */
export function InvoiceRow({ invoice: i, showScope, highlight }: { invoice: Invoice; showScope?: boolean; highlight?: boolean }) {
  const d = useData();
  const m = useMutate();
  const forms = useForms();
  const hasFile = d.files.some((f) => f.invoiceId === i.id);
  const scope = d.scopes.find((s) => s.id === i.scopeId);
  const overdue = invoiceOverdue(i);
  const issueSoon = i.status === "planned" && i.plannedDate && daysUntil(i.plannedDate) <= 2;

  const issue = () => {
    const issueDate = today();
    const paymentDue = i.paymentDue ?? addDaysISO(issueDate, 14);
    m.update("invoices", i.id, { status: "issued", issueDate, paymentDue });
    forms.open({ kind: "invoice", invoice: { ...i, status: "issued", recurring: false, issueDate, paymentDue } });
  };

  return (
    <ListRow
      stripe={showScope ? scope?.color : undefined}
      editHint={false}
      onClick={() => forms.open({ kind: "invoice", invoice: i })}
      leading={
        highlight && (
          <span className="flex size-8 items-center justify-center rounded-control bg-accent text-on-accent" aria-hidden>
            <Receipt size={18} />
          </span>
        )
      }
      title={
        highlight && (i.number || i.description) ? (
          <>
            <span className="font-semibold text-accent-ink">Faktura</span> · {i.number || i.description}
          </>
        ) : (
          i.number || i.description || "Faktura"
        )
      }
      meta={
        <>
          {i.status === "planned" && (issueSoon ? <DueBadge date={i.plannedDate} prefix="Wystawić: " /> : <span>wystawić {fmtDate(i.plannedDate)}</span>)}
          {i.status === "issued" &&
            (overdue ? <Badge tone="danger">zapłata po terminie — {-daysUntil(i.paymentDue!)} dni</Badge> : <span>zapłata do {fmtDate(i.paymentDue)}</span>)}
          {i.status === "paid" && <span>opłacona {fmtDate(i.paidDate)}</span>}
          {showScope && <ScopeTag scope={scope} />}
          {i.number && i.description && <span>{i.description}</span>}
          {i.recurring && <Repeat size={14} aria-label="co miesiąc" />}
          {hasFile && <Paperclip size={14} aria-label="plik" />}
        </>
      }
      trailing={
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className="text-base font-bold tabular-nums">{money(i.amountGross)}</span>
          {i.status !== "paid" && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (i.status === "planned") issue();
                else m.update("invoices", i.id, { status: "paid", paidDate: today() });
              }}
              className="inline-flex min-h-tap items-center gap-1.5 rounded-control border border-line bg-surface-2 px-3 text-sm font-semibold hover:border-line-strong hover:bg-surface-3"
            >
              {i.status === "planned" ? <Send size={16} aria-hidden /> : <CheckCircle2 size={16} aria-hidden />}
              {i.status === "planned" ? "Wystaw" : "Opłacona"}
            </button>
          )}
        </div>
      }
    />
  );
}
