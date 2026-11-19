import type { Contact, DocumentLink, InputOf, Note, TaskList, WaitingItem } from "@el/shared";
import { DictateButton, Field, Input, Modal, Select, Textarea, autoFocusDesktop } from "../components/ui";
import { FormBody, FormFooter, Row, ScopeSelect, ToggleRow, nn, useFormState, useTried } from "../components/formParts";
import { uid } from "../lib/api";
import { useData, useMutate } from "../lib/data";
import { listsOf, officeOf } from "../lib/model";
import { today } from "../lib/dates";

export function WaitingForm({ item, defaults, onClose }: { item?: WaitingItem; defaults?: Partial<InputOf<"waiting">>; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const [v, set] = useFormState({
    what: item?.what ?? defaults?.what ?? "",
    fromWhom: item?.fromWhom ?? defaults?.fromWhom ?? "",
    dueDate: item?.dueDate ?? defaults?.dueDate ?? "",
    scopeId: item?.scopeId ?? defaults?.scopeId ?? officeOf(d).id,
    notes: item?.notes ?? defaults?.notes ?? "",
    taskId: item?.taskId ?? defaults?.taskId ?? "",
    done: item?.done ?? false,
  });
  const tasks = d.tasks.filter((t) => t.scopeId === v.scopeId && (!t.done || t.id === v.taskId));
  const valid = !!v.what.trim();
  const [tried, attempt] = useTried();
  const save = () => {
    if (!valid) return attempt();
    const data = { ...v, what: v.what.trim(), fromWhom: nn(v.fromWhom), dueDate: nn(v.dueDate), notes: nn(v.notes), taskId: nn(v.taskId) };
    if (item) m.update("waiting", item.id, data);
    else m.create("waiting", data);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={item ? "Edytuj „Czekam na…”" : "Czekam na…"} footer={<FormFooter onCancel={onClose} onDelete={item ? () => (m.remove("waiting", item.id), onClose()) : undefined} />}>
      <FormBody onSubmit={save}>
        <Field label="Na co czekasz?" error={tried && !valid && "Wpisz, na co czekasz"}>
          <Input autoFocus={autoFocusDesktop} value={v.what} onChange={(e) => set("what", e.target.value)} placeholder="np. Rysunki od architekta…" autoComplete="off" />
        </Field>
        <Row>
          <Field label="Od kogo">
            <Input value={v.fromWhom} onChange={(e) => set("fromWhom", e.target.value)} placeholder="np. Biuro architektoniczne…" autoComplete="off" />
          </Field>
          <Field label="Do kiedy">
            <Input type="date" value={v.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
          </Field>
        </Row>
        <Field label="Biuro / budowa">
          <ScopeSelect value={v.scopeId} onChange={(id) => set("scopeId", id)} />
        </Field>
        {tasks.length > 0 && (
          <Field label="Powiązane zadanie (opcjonalnie)">
            <Select value={v.taskId} onChange={(e) => set("taskId", e.target.value)}>
              <option value="">— brak —</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="Notatka">
          <Textarea value={v.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
        {item && <ToggleRow checked={v.done} onChange={(x) => set("done", x)} label="Otrzymane / załatwione" />}
      </FormBody>
    </Modal>
  );
}

export function NoteForm({ note, defaults, onClose }: { note?: Note; defaults?: Partial<InputOf<"notes">>; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const [v, set, , append] = useFormState({
    title: note?.title ?? defaults?.title ?? "",
    body: note?.body ?? defaults?.body ?? "",
    scopeId: note?.scopeId ?? defaults?.scopeId ?? officeOf(d).id,
    date: note?.date ?? defaults?.date ?? today(),
  });
  const valid = !!(v.title.trim() || v.body.trim());
  const [tried, attempt] = useTried();
  const dirty = !note ? valid : v.title !== note.title || v.body !== note.body;
  const close = () => {
    if (dirty && !confirm("Masz niezapisaną notatkę. Zamknąć bez zapisywania?")) return;
    onClose();
  };
  const save = () => {
    if (!valid) return attempt();
    const data = { ...v, date: nn(v.date) };
    if (note) m.update("notes", note.id, data);
    else m.create("notes", data);
    onClose();
  };
  return (
    <Modal open onClose={close} title={note ? "Edytuj notatkę" : "Nowa notatka"} footer={<FormFooter onCancel={close} onDelete={note ? () => (m.remove("notes", note.id), onClose()) : undefined} />}>
      <FormBody onSubmit={save}>
        <Field label="Tytuł" error={tried && !valid && "Wpisz tytuł albo treść notatki"}>
          <Input autoFocus={autoFocusDesktop} value={v.title} onChange={(e) => set("title", e.target.value)} autoComplete="off" />
        </Field>
        <Field label="Treść">
          <Textarea value={v.body} onChange={(e) => set("body", e.target.value)} className="min-h-40" placeholder="Możesz dyktować – mikrofon na klawiaturze iPhone’a / iPada." />
          <div className="flex justify-end">
            <DictateButton onText={(t) => append("body", t)} />
          </div>
        </Field>
        <Row>
          <Field label="Biuro / budowa">
            <ScopeSelect value={v.scopeId} onChange={(id) => set("scopeId", id)} />
          </Field>
          <Field label="Data">
            <Input type="date" value={v.date ?? ""} onChange={(e) => set("date", e.target.value)} />
          </Field>
        </Row>
      </FormBody>
    </Modal>
  );
}

export function ContactForm({ contact, defaults, onClose }: { contact?: Contact; defaults?: Partial<InputOf<"contacts">>; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const [v, set] = useFormState({
    name: contact?.name ?? defaults?.name ?? "",
    company: contact?.company ?? "",
    role: contact?.role ?? "",
    phone: contact?.phone ?? "",
    email: contact?.email ?? "",
    notes: contact?.notes ?? "",
    scopeId: contact?.scopeId ?? defaults?.scopeId ?? officeOf(d).id,
  });
  const valid = !!v.name.trim();
  const [tried, attempt] = useTried();
  const save = () => {
    if (!valid) return attempt();
    const data = { ...v, name: v.name.trim(), company: nn(v.company), role: nn(v.role), phone: nn(v.phone), email: nn(v.email), notes: nn(v.notes) };
    if (contact) m.update("contacts", contact.id, data);
    else m.create("contacts", data);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={contact ? "Edytuj kontakt" : "Nowy kontakt"} footer={<FormFooter onCancel={onClose} onDelete={contact ? () => (m.remove("contacts", contact.id), onClose()) : undefined} />}>
      <FormBody onSubmit={save}>
        <Field label="Imię i nazwisko" error={tried && !valid && "Wpisz imię i nazwisko"}>
          <Input autoFocus={autoFocusDesktop} value={v.name} onChange={(e) => set("name", e.target.value)} autoComplete="off" autoCapitalize="words" />
        </Field>
        <Row>
          <Field label="Firma">
            <Input value={v.company} onChange={(e) => set("company", e.target.value)} autoComplete="off" />
          </Field>
          <Field label="Rola">
            <Input value={v.role} onChange={(e) => set("role", e.target.value)} placeholder="kierownik, wykonawca, inwestor…" list="contact-roles" autoComplete="off" />
            <datalist id="contact-roles">
              {["Kierownik budowy", "Kierownik robót elektrycznych", "Wykonawca", "Inwestor", "Architekt", "Projektant"].map((r) => (
                <option key={r} value={r} />
              ))}
            </datalist>
          </Field>
        </Row>
        <Row>
          <Field label="Telefon">
            {/* autocomplete off: this is someone else's number, not the user's own */}
            <Input type="tel" inputMode="tel" autoComplete="off" value={v.phone} onChange={(e) => set("phone", e.target.value)} placeholder="np. 600 100 200…" />
          </Field>
          <Field label="E-mail">
            <Input type="email" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} value={v.email} onChange={(e) => set("email", e.target.value)} placeholder="np. jan@firma.pl…" />
          </Field>
        </Row>
        <Field label="Biuro / budowa">
          <ScopeSelect value={v.scopeId} onChange={(id) => set("scopeId", id)} />
        </Field>
        <Field label="Notatka">
          <Textarea value={v.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </FormBody>
    </Modal>
  );
}

export function ListForm({ list, defaults, onCreated, onClose }: { list?: TaskList; defaults?: Partial<InputOf<"taskLists">>; onCreated?: (id: string) => void; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const scopeId = list?.scopeId ?? defaults?.scopeId ?? officeOf(d).id;
  const [v, set] = useFormState({ name: list?.name ?? "", scopeId });
  const siblings = listsOf(d, v.scopeId);
  const count = list ? d.tasks.filter((t) => t.listId === list.id).length : 0;
  const valid = !!v.name.trim();
  const [tried, attempt] = useTried();
  const save = () => {
    if (!valid) return attempt();
    if (list) m.update("taskLists", list.id, { name: v.name.trim() });
    else {
      const id = uid();
      m.create("taskLists", { id, name: v.name.trim(), scopeId: v.scopeId, sortOrder: siblings.length });
      onCreated?.(id);
    }
    onClose();
  };
  const canDelete = list && listsOf(d, list.scopeId).length > 1;
  return (
    <Modal
      open
      onClose={onClose}
      title={list ? "Edytuj listę" : "Nowa lista zadań"}
      footer={<FormFooter onCancel={onClose} deleteLabel={count ? `Usuń listę (${count} zad.)` : "Usuń listę"} onDelete={canDelete ? () => (m.remove("taskLists", list.id), onClose()) : undefined} />}
    >
      <FormBody onSubmit={save}>
        <Field label="Nazwa listy" error={tried && !valid && "Wpisz nazwę listy"}>
          <Input autoFocus={autoFocusDesktop} value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="np. Pilne, Projekt X, Sprawy organizacyjne…" autoComplete="off" />
        </Field>
        {!list && (
          <Field label="Biuro / budowa">
            <ScopeSelect value={v.scopeId} onChange={(id) => set("scopeId", id)} />
          </Field>
        )}
        {list && !canDelete && <p className="text-sm text-muted">To jedyna lista – nie można jej usunąć.</p>}
      </FormBody>
    </Modal>
  );
}

export function DocumentForm({ doc, defaults, onClose }: { doc?: DocumentLink; defaults?: Partial<InputOf<"documents">>; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const [v, set] = useFormState({
    name: doc?.name ?? defaults?.name ?? "",
    url: doc?.url ?? defaults?.url ?? "",
    revision: doc?.revision ?? defaults?.revision ?? "",
    category: doc?.category ?? defaults?.category ?? "",
    notes: doc?.notes ?? "",
    isCurrent: doc?.isCurrent ?? true,
    scopeId: doc?.scopeId ?? defaults?.scopeId ?? officeOf(d).id,
  });
  const categories = [...new Set(["Projekt", "Schemat", "Protokół pomiarów", "Umowa", ...d.documents.map((x) => x.category).filter(Boolean)])] as string[];
  const valid = !!v.name.trim();
  const [tried, attempt] = useTried();
  const save = () => {
    if (!valid) return attempt();
    const data = { ...v, name: v.name.trim(), url: nn(v.url), revision: nn(v.revision), category: nn(v.category), notes: nn(v.notes) };
    if (data.isCurrent) {
      for (const other of d.documents.filter((x) => x.scopeId === v.scopeId && x.name === data.name && x.isCurrent && x.id !== doc?.id)) {
        m.update("documents", other.id, { isCurrent: false });
      }
    }
    if (doc) m.update("documents", doc.id, data);
    else m.create("documents", data);
    onClose();
  };
  return (
    <Modal open onClose={onClose} title={doc ? "Edytuj dokument" : "Nowy dokument / rewizja"} footer={<FormFooter onCancel={onClose} onDelete={doc ? () => (m.remove("documents", doc.id), onClose()) : undefined} />}>
      <FormBody onSubmit={save}>
        <Field label="Nazwa dokumentu" error={tried && !valid && "Wpisz nazwę dokumentu"}>
          <Input autoFocus={autoFocusDesktop} value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="np. Projekt wykonawczy – instalacje elektryczne…" autoComplete="off" />
        </Field>
        <Row>
          <Field label="Rewizja / wersja">
            <Input value={v.revision} onChange={(e) => set("revision", e.target.value)} placeholder="np. C" autoComplete="off" autoCapitalize="characters" />
          </Field>
          <Field label="Kategoria">
            <Input value={v.category} onChange={(e) => set("category", e.target.value)} list="doc-cats" autoComplete="off" />
            <datalist id="doc-cats">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
        </Row>
        <Field label="Link (iCloud Drive / Google Drive / OneDrive)" hint="Duże pliki zostają w folderach w chmurze – tu trzymamy tylko link.">
          <Input type="url" inputMode="url" spellCheck={false} autoCapitalize="none" autoComplete="off" value={v.url} onChange={(e) => set("url", e.target.value)} placeholder="https://…" />
        </Field>
        <ToggleRow checked={v.isCurrent} onChange={(x) => set("isCurrent", x)} label="Aktualna wersja" hint="Poprzednie rewizje o tej samej nazwie zostaną oznaczone jako nieaktualne." />
        <Field label="Notatka">
          <Textarea value={v.notes} onChange={(e) => set("notes", e.target.value)} />
        </Field>
      </FormBody>
    </Modal>
  );
}
