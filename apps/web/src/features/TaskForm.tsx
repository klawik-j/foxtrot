import { Plus } from "lucide-react";
import { useEffect } from "react";
import type { InputOf, Task } from "@el/shared";
import { Button, DictateButton, Field, Input, Modal, Select, Textarea, autoFocusDesktop } from "../components/ui";
import { FormBody, FormFooter, Row, ScopeSelect, ToggleRow, nn, useFormState, useTried } from "../components/formParts";
import { useData, useMutate } from "../lib/data";
import { listsOf, officeOf, plannedVisits, scopeById } from "../lib/model";
import { fmtDate } from "../lib/dates";
import { useForms } from "./forms";

export function TaskForm({ task, defaults, onClose }: { task?: Task; defaults?: Partial<InputOf<"tasks">>; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const forms = useForms();
  const initialScope = task?.scopeId ?? defaults?.scopeId ?? officeOf(d).id;
  const [v, set, , append] = useFormState({
    title: task?.title ?? defaults?.title ?? "",
    scopeId: initialScope,
    listId: task?.listId ?? defaults?.listId ?? listsOf(d, initialScope)[0]?.id ?? "",
    dueDate: task?.dueDate ?? defaults?.dueDate ?? "",
    dueTime: task?.dueTime ?? defaults?.dueTime ?? "",
    notes: task?.notes ?? defaults?.notes ?? "",
    showInCalendar: task?.showInCalendar ?? defaults?.showInCalendar ?? true,
    nextVisit: task?.nextVisit ?? defaults?.nextVisit ?? false,
    visitId: task?.visitId ?? defaults?.visitId ?? "",
    done: task?.done ?? false,
  });
  const lists = listsOf(d, v.scopeId);
  const scope = scopeById(d, v.scopeId);
  const visits = scope?.kind === "site" ? plannedVisits(d, v.scopeId, "0000-00-00") : [];

  useEffect(() => {
    if (!lists.some((l) => l.id === v.listId)) set("listId", lists[0]?.id ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.scopeId, lists.length]);

  const [tried, attempt] = useTried();
  const save = () => {
    if (!v.title.trim() || !v.listId) return attempt();
    const data = {
      title: v.title.trim(),
      scopeId: v.scopeId,
      listId: v.listId,
      dueDate: nn(v.dueDate),
      dueTime: v.dueDate ? nn(v.dueTime) : null,
      notes: nn(v.notes),
      showInCalendar: v.showInCalendar,
      nextVisit: scope?.kind === "site" ? v.nextVisit : false,
      visitId: scope?.kind === "site" ? nn(v.visitId) : null,
      done: v.done,
    };
    if (task) m.update("tasks", task.id, data);
    else m.create("tasks", { ...data, defectId: defaults?.defectId ?? null });
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={task ? "Edytuj zadanie" : "Nowe zadanie"}
      footer={<FormFooter onCancel={onClose} onDelete={task ? () => (m.remove("tasks", task.id), onClose()) : undefined} />}
    >
      <FormBody onSubmit={save}>
        <Field label="Zadanie" error={tried && !v.title.trim() && "Wpisz, co trzeba zrobić"}>
          <Input autoFocus={autoFocusDesktop} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Co trzeba zrobić?" autoComplete="off" enterKeyHint="next" />
        </Field>
        <Row>
          <Field label="Biuro / budowa">
            <ScopeSelect value={v.scopeId} onChange={(id) => set("scopeId", id)} />
          </Field>
          <Field label="Lista" error={tried && !v.listId && "Utwórz lub wybierz listę"}>
            <div className="flex gap-2">
              <Select value={v.listId} onChange={(e) => set("listId", e.target.value)}>
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
              <Button
                size="md"
                className="w-tap-lg px-0"
                icon={<Plus size={20} aria-hidden />}
                aria-label="Nowa lista"
                title="Nowa lista"
                onClick={() => forms.open({ kind: "list", defaults: { scopeId: v.scopeId }, onCreated: (id) => set("listId", id) })}
              />
            </div>
          </Field>
        </Row>
        <Row>
          <Field label="Termin (do kiedy)">
            <Input type="date" value={v.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
          </Field>
          <Field label="Godzina (opcjonalnie)">
            <Input type="time" value={v.dueTime} disabled={!v.dueDate} onChange={(e) => set("dueTime", e.target.value)} />
          </Field>
        </Row>
        <Field label="Notatka">
          <Textarea value={v.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Szczegóły (opcjonalnie)…" />
          <div className="flex justify-end">
            <DictateButton onText={(t) => append("notes", t)} />
          </div>
        </Field>
        {v.dueDate && <ToggleRow checked={v.showInCalendar} onChange={(x) => set("showInCalendar", x)} label="Pokaż w kalendarzu" hint="Zadanie z terminem pojawi się w kalendarzu obok spotkań." />}
        {scope?.kind === "site" && (
          <>
            <ToggleRow checked={v.nextVisit} onChange={(x) => set("nextVisit", x)} label="Na następną wizytę" hint="Pojawi się w przygotowaniu do najbliższej zaplanowanej wizyty." />
            {visits.length > 0 && (
              <Field label="Przypisz do konkretnej wizyty">
                <Select value={v.visitId} onChange={(e) => set("visitId", e.target.value)}>
                  <option value="">— brak —</option>
                  {visits.map((x) => (
                    <option key={x.id} value={x.id}>
                      {fmtDate(x.date)} {x.time ?? ""} – {x.title}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
          </>
        )}
        {task && <ToggleRow checked={v.done} onChange={(x) => set("done", x)} label="Wykonane" />}
      </FormBody>
    </Modal>
  );
}
