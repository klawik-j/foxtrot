import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { CalEvent, Contact, Defect, DocumentLink, Invoice, Note, Scope, Task, TaskList, Visit, WaitingItem, InputOf } from "@el/shared";
import { TaskForm } from "./TaskForm";
import { EventForm, VisitForm } from "./EventForms";
import { ContactForm, DocumentForm, ListForm, NoteForm, WaitingForm } from "./SimpleForms";
import { ScopeForm } from "./ScopeForm";
import { InvoiceForm } from "./InvoiceForm";
import { DefectForm, DefectView } from "./Defects";
import { QuickAdd } from "./QuickAdd";
import { DaySheet } from "./DaySheet";

export type FormReq =
  | { kind: "quick"; scopeId?: string }
  | { kind: "day"; date: string; scopeIds?: string[] }
  | { kind: "task"; task?: Task; defaults?: Partial<InputOf<"tasks">> }
  | { kind: "event"; event?: CalEvent; defaults?: Partial<InputOf<"events">> }
  | { kind: "visit"; visit?: Visit; defaults?: Partial<InputOf<"visits">>; openAfterCreate?: boolean }
  | { kind: "waiting"; item?: WaitingItem; defaults?: Partial<InputOf<"waiting">> }
  | { kind: "note"; note?: Note; defaults?: Partial<InputOf<"notes">> }
  | { kind: "contact"; contact?: Contact; defaults?: Partial<InputOf<"contacts">> }
  | { kind: "list"; list?: TaskList; defaults?: Partial<InputOf<"taskLists">>; onCreated?: (id: string) => void }
  | { kind: "scope"; scope?: Scope }
  | { kind: "document"; doc?: DocumentLink; defaults?: Partial<InputOf<"documents">> }
  | { kind: "invoice"; invoice?: Invoice; defaults?: Partial<InputOf<"invoices">> }
  | { kind: "defect"; defect?: Defect; defaults?: Partial<InputOf<"defects">>; contextVisitId?: string }
  | { kind: "defectView"; defectId: string; contextVisitId?: string };

type Ctx = { open: (req: FormReq) => void; close: () => void };
const FormsCtx = createContext<Ctx>({ open: () => undefined, close: () => undefined });
export const useForms = () => useContext(FormsCtx);

let formSeq = 0;

export function FormsProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<{ id: number; req: FormReq }[]>([]);
  // Forms opened from inside another form (e.g. "new list" from a task) stack on top; lower forms stay mounted so their state survives.
  const open = useCallback((req: FormReq) => setStack((s) => [...s, { id: ++formSeq, req }]), []);
  const close = useCallback(() => setStack((s) => s.slice(0, -1)), []);
  const replace = useCallback((req: FormReq) => setStack((s) => [...s.slice(0, -1), { id: ++formSeq, req }]), []);

  return (
    <FormsCtx.Provider value={{ open, close }}>
      {children}
      {stack.map((f) => (
        <FormHost key={f.id} req={f.req} close={close} replace={replace} />
      ))}
    </FormsCtx.Provider>
  );
}

function FormHost({ req, close, replace }: { req: FormReq; close: () => void; replace: (r: FormReq) => void }) {
  switch (req.kind) {
    case "quick":
      return <QuickAdd scopeId={req.scopeId} onClose={close} onPick={replace} />;
    case "day":
      return <DaySheet date={req.date} scopeIds={req.scopeIds} onClose={close} />;
    case "task":
      return <TaskForm task={req.task} defaults={req.defaults} onClose={close} />;
    case "event":
      return <EventForm event={req.event} defaults={req.defaults} onClose={close} />;
    case "visit":
      return <VisitForm visit={req.visit} defaults={req.defaults} openAfterCreate={req.openAfterCreate} onClose={close} />;
    case "waiting":
      return <WaitingForm item={req.item} defaults={req.defaults} onClose={close} />;
    case "note":
      return <NoteForm note={req.note} defaults={req.defaults} onClose={close} />;
    case "contact":
      return <ContactForm contact={req.contact} defaults={req.defaults} onClose={close} />;
    case "list":
      return <ListForm list={req.list} defaults={req.defaults} onCreated={req.onCreated} onClose={close} />;
    case "scope":
      return <ScopeForm scope={req.scope} onClose={close} />;
    case "document":
      return <DocumentForm doc={req.doc} defaults={req.defaults} onClose={close} />;
    case "invoice":
      return <InvoiceForm invoice={req.invoice} defaults={req.defaults} onClose={close} />;
    case "defect":
      return <DefectForm defect={req.defect} defaults={req.defaults} contextVisitId={req.contextVisitId} onClose={close} />;
    case "defectView":
      return <DefectView defectId={req.defectId} contextVisitId={req.contextVisitId} onClose={close} />;
  }
}
