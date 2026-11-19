import type { InputOf, Invoice } from "@el/shared";
import { Field, Input, Modal, ScopeTag, Select, Textarea } from "../components/ui";
import { FormBody, FormFooter, Row, ToggleRow, nn, useFormState } from "../components/formParts";
import { AttachmentList, AttachIcon, UploadButton } from "../components/Files";
import { useData, useMutate } from "../lib/data";
import { addDaysISO, today } from "../lib/dates";
import { scopeById } from "../lib/model";

const num = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
const round2 = (n: number) => Math.round(n * 100) / 100;

export function InvoiceForm({ invoice, defaults, onClose }: { invoice?: Invoice; defaults?: Partial<InputOf<"invoices">>; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const scopeId = invoice?.scopeId ?? defaults?.scopeId ?? "";
  const scope = scopeById(d, scopeId);
  const [v, set, setAll] = useFormState({
    status: invoice?.status ?? defaults?.status ?? "planned",
    description: invoice?.description ?? defaults?.description ?? "",
    amountNet: invoice?.amountNet?.toString() ?? "",
    vatRate: (invoice?.vatRate ?? 23).toString(),
    amountGross: invoice?.amountGross?.toString() ?? "",
    plannedDate: invoice?.plannedDate ?? defaults?.plannedDate ?? today(),
    number: invoice?.number ?? "",
    issueDate: invoice?.issueDate ?? "",
    paymentDue: invoice?.paymentDue ?? "",
    paidDate: invoice?.paidDate ?? "",
    recurring: invoice?.recurring ?? false,
    notes: invoice?.notes ?? "",
  });
  const files = invoice ? d.files.filter((f) => f.invoiceId === invoice.id) : [];

  const setNet = (s: string) => {
    const n = num(s);
    const vat = num(v.vatRate) ?? 0;
    setAll((x) => ({ ...x, amountNet: s, amountGross: n == null ? x.amountGross : String(round2(n * (1 + vat / 100))) }));
  };
  const setVat = (s: string) => {
    const n = num(v.amountNet);
    const vat = num(s) ?? 0;
    setAll((x) => ({ ...x, vatRate: s, amountGross: n == null ? x.amountGross : String(round2(n * (1 + vat / 100))) }));
  };
  const setStatus = (s: typeof v.status) => {
    setAll((x) => ({
      ...x,
      status: s,
      issueDate: s !== "planned" && !x.issueDate ? today() : x.issueDate,
      paymentDue: s !== "planned" && !x.paymentDue ? addDaysISO(x.issueDate || today(), 14) : x.paymentDue,
      paidDate: s === "paid" && !x.paidDate ? today() : x.paidDate,
    }));
  };

  const save = () => {
    const data = {
      status: v.status,
      description: nn(v.description),
      amountNet: num(v.amountNet),
      vatRate: num(v.vatRate),
      amountGross: num(v.amountGross),
      plannedDate: nn(v.plannedDate),
      number: nn(v.number),
      issueDate: nn(v.issueDate),
      paymentDue: nn(v.paymentDue),
      paidDate: v.status === "paid" ? nn(v.paidDate) : null,
      recurring: v.recurring,
      notes: nn(v.notes),
    };
    if (invoice) m.update("invoices", invoice.id, data);
    else m.create("invoices", { ...data, scopeId });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={invoice ? "Faktura" : "Nowa faktura"}
      footer={<FormFooter onCancel={onClose} onDelete={invoice ? () => (m.remove("invoices", invoice.id), onClose()) : undefined} />}
    >
      <FormBody onSubmit={save}>
        <p className="-mt-1 flex items-center gap-2 text-base text-muted">
          Budowa: <ScopeTag scope={scope} variant="chip" />
        </p>
        <Row>
          <Field label="Status">
            <Select value={v.status} onChange={(e) => setStatus(e.target.value as typeof v.status)}>
              <option value="planned">Planowana</option>
              <option value="issued">Wystawiona</option>
              <option value="paid">Opłacona</option>
            </Select>
          </Field>
          <Field label="Za co">
            <Input value={v.description} onChange={(e) => set("description", e.target.value)} placeholder="np. Nadzór – listopad…" autoComplete="off" />
          </Field>
        </Row>
        <div className="grid grid-cols-[1fr_5rem_1fr] gap-2 sm:gap-3">
          <Field label="Netto (zł)">
            <Input inputMode="decimal" autoComplete="off" className="tabular-nums" value={v.amountNet} onChange={(e) => setNet(e.target.value)} />
          </Field>
          <Field label="VAT %">
            <Input inputMode="decimal" autoComplete="off" className="tabular-nums" value={v.vatRate} onChange={(e) => setVat(e.target.value)} />
          </Field>
          <Field label="Brutto (zł)">
            <Input inputMode="decimal" autoComplete="off" className="tabular-nums" value={v.amountGross} onChange={(e) => set("amountGross", e.target.value)} />
          </Field>
        </div>
        {v.status === "planned" ? (
          <>
            <Field label="Planowana data wystawienia">
              <Input type="date" value={v.plannedDate ?? ""} onChange={(e) => set("plannedDate", e.target.value)} />
            </Field>
            <ToggleRow checked={v.recurring} onChange={(x) => set("recurring", x)} label="Co miesiąc" hint="Po wystawieniu automatycznie zaplanujemy kolejną fakturę za miesiąc." />
          </>
        ) : (
          <>
            <Row>
              <Field label="Numer faktury">
                <Input value={v.number} onChange={(e) => set("number", e.target.value)} placeholder="np. FV/11/2026" autoComplete="off" spellCheck={false} />
              </Field>
              <Field label="Data wystawienia">
                <Input type="date" value={v.issueDate} onChange={(e) => set("issueDate", e.target.value)} />
              </Field>
            </Row>
            <Row>
              <Field label="Termin płatności">
                <Input type="date" value={v.paymentDue} onChange={(e) => set("paymentDue", e.target.value)} />
              </Field>
              {v.status === "paid" && (
                <Field label="Data zapłaty">
                  <Input type="date" value={v.paidDate} onChange={(e) => set("paidDate", e.target.value)} />
                </Field>
              )}
            </Row>
          </>
        )}
        <Field label="Notatka">
          <Textarea value={v.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
        {invoice ? (
          <div className="flex flex-col gap-2">
            <span className="text-sm font-semibold">Plik faktury (PDF / zdjęcie)</span>
            <AttachmentList files={files} />
            <div>
              <UploadButton meta={{ scopeId, invoiceId: invoice.id, role: "invoice" }} accept="application/pdf,image/*" label="Dołącz plik" icon={<AttachIcon size={18} aria-hidden />} />
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted">Plik PDF lub zdjęcie faktury dołączysz po zapisaniu.</p>
        )}
      </FormBody>
    </Modal>
  );
}
