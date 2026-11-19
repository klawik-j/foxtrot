import { AlertTriangle, CalendarPlus, Clock, HardHat, ListPlus, StickyNote } from "lucide-react";
import { useState } from "react";
import { Button, Field, Input, Modal, Select, autoFocusDesktop } from "../components/ui";
import { ScopeSelect } from "../components/formParts";
import { useData, useMutate } from "../lib/data";
import { listsOf, officeOf, scopeById } from "../lib/model";
import type { FormReq } from "./forms";

export function QuickAdd({ scopeId: initial, onClose, onPick }: { scopeId?: string; onClose: () => void; onPick: (r: FormReq) => void }) {
  const d = useData();
  const m = useMutate();
  const [scopeId, setScopeId] = useState(initial && scopeById(d, initial) ? initial : officeOf(d).id);
  const lists = listsOf(d, scopeId);
  const [listId, setListId] = useState(lists[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const scope = scopeById(d, scopeId);
  const isSite = scope?.kind === "site";
  const effectiveList = lists.some((l) => l.id === listId) ? listId : lists[0]?.id;

  const addTask = () => {
    if (!title.trim() || !effectiveList) return;
    m.create("tasks", { scopeId, listId: effectiveList, title: title.trim(), dueDate: due || null });
    onClose();
  };

  const tiles = [
    { label: "Spotkanie", icon: CalendarPlus, req: { kind: "event", defaults: { scopeId } } as FormReq },
    ...(isSite ? [{ label: "Wizyta", icon: HardHat, req: { kind: "visit", defaults: { scopeId }, openAfterCreate: true } as FormReq }] : []),
    { label: "Notatka", icon: StickyNote, req: { kind: "note", defaults: { scopeId } } as FormReq },
    { label: "Czekam na…", icon: Clock, req: { kind: "waiting", defaults: { scopeId } } as FormReq },
    ...(isSite ? [{ label: "Usterka", icon: AlertTriangle, req: { kind: "defect", defaults: { scopeId } } as FormReq }] : []),
  ];

  return (
    <Modal open onClose={onClose} title="Szybkie dodawanie">
      <div className="flex flex-col gap-5">
        <Field label="Gdzie">
          <ScopeSelect value={scopeId} onChange={setScopeId} />
        </Field>
        <form
          className="flex flex-col gap-3 rounded-card border border-line bg-surface-2 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            addTask();
          }}
        >
          <h3 className="flex items-center gap-2 text-base font-bold">
            <ListPlus size={20} aria-hidden /> Zadanie
          </h3>
          <Field label="Co trzeba zrobić?">
            <Input autoFocus={autoFocusDesktop} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="np. Zadzwonić do wykonawcy…" autoComplete="off" enterKeyHint="done" />
          </Field>
          <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
            <Field label="Lista">
              <Select value={effectiveList} onChange={(e) => setListId(e.target.value)}>
                {lists.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Termin">
              <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
            </Field>
          </div>
          <Button type="submit" variant="primary" disabled={!title.trim()}>
            Dodaj zadanie
          </Button>
        </form>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {tiles.map((t) => (
            <button
              key={t.label}
              type="button"
              onClick={() => onPick(t.req)}
              className="flex min-h-20 flex-col items-center justify-center gap-2 rounded-card border border-line bg-surface px-3 py-3 text-base font-semibold transition-[background-color,border-color] duration-150 hover:border-line-strong hover:bg-surface-2"
            >
              <t.icon size={24} aria-hidden />
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
