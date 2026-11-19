import { HardHat, Link2, Pencil, Plus, StickyNote, Wrench } from "lucide-react";
import { useState } from "react";
import type { Task } from "@el/shared";
import { Button, Checkbox, Chips, DisclosureButton, DueBadge, EmptyState, IconButton, Input, ListRow, ScopeTag } from "../components/ui";
import { ToggleRow } from "../components/formParts";
import { useData, useMutate } from "../lib/data";
import { fmtDate } from "../lib/dates";
import { listsOf, scopeById, sortTasks } from "../lib/model";
import { useForms } from "./forms";

export function TaskRow({ task, showScope = true, inNextVisit }: { task: Task; showScope?: boolean; inNextVisit?: boolean }) {
  const d = useData();
  const m = useMutate();
  const forms = useForms();
  const scope = scopeById(d, task.scopeId);
  const visit = task.visitId ? d.visits.find((v) => v.id === task.visitId) : undefined;
  return (
    <ListRow
      muted={task.done}
      stripe={showScope ? scope?.color : undefined}
      onClick={() => forms.open({ kind: "task", task })}
      leading={<Checkbox checked={task.done} color={scope?.color} onChange={(v) => m.update("tasks", task.id, { done: v })} label="Wykonane" />}
      title={<span className={task.done ? "line-through" : undefined}>{task.title}</span>}
      meta={
        <>
          <DueBadge date={task.dueDate} done={task.done} />
          {task.dueTime && <span>{task.dueTime}</span>}
          {showScope && <ScopeTag scope={scope} />}
          {task.nextVisit && !task.done && !visit && !inNextVisit && (
            <span className="inline-flex items-center gap-1 font-medium text-info" title="Na następną wizytę">
              <HardHat size={14} aria-hidden /> następna wizyta
            </span>
          )}
          {visit && (
            <span className="inline-flex items-center gap-1">
              <Link2 size={14} aria-hidden /> wizyta {fmtDate(visit.date)}
            </span>
          )}
          {task.defectId && (
            <span className="inline-flex items-center gap-1 font-medium text-danger" title="Powiązana usterka">
              <Wrench size={14} aria-hidden /> usterka
            </span>
          )}
          {task.notes && <StickyNote size={14} aria-label="Ma notatkę" />}
        </>
      }
    />
  );
}

function TaskGroup({ tasks, showScope, emptyText }: { tasks: Task[]; showScope?: boolean; emptyText?: string }) {
  const [showDone, setShowDone] = useState(false);
  const open = sortTasks(tasks.filter((t) => !t.done));
  const done = sortTasks(tasks.filter((t) => t.done));
  return (
    <div className="flex flex-col gap-2">
      {open.length === 0 && emptyText && <p className="px-1 py-1 text-base text-muted">{emptyText}</p>}
      {open.map((t) => (
        <TaskRow key={t.id} task={t} showScope={showScope} />
      ))}
      {done.length > 0 && (
        <DisclosureButton open={showDone} onToggle={() => setShowDone(!showDone)}>
          Wykonane ({done.length})
        </DisclosureButton>
      )}
      {showDone && done.map((t) => <TaskRow key={t.id} task={t} showScope={showScope} />)}
    </div>
  );
}

function InlineAdd({ scopeId, listId }: { scopeId: string; listId?: string }) {
  const m = useMutate();
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  if (!listId) return null;
  const add = () => {
    if (!title.trim()) return;
    m.create("tasks", { scopeId, listId, title: title.trim(), dueDate: due || null });
    setTitle("");
    setDue("");
  };
  return (
    <form
      className="flex flex-wrap gap-2 sm:flex-nowrap"
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <label className="sr-only" htmlFor={`add-${listId}`}>
        Nowe zadanie
      </label>
      <Input id={`add-${listId}`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dodaj zadanie…" enterKeyHint="done" autoComplete="off" className="min-w-0 flex-1 basis-48" />
      {title.trim() && (
        <label className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold sm:flex-none">
          <span className="shrink-0">Do kiedy</span>
          <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="min-w-0 sm:w-44" />
        </label>
      )}
      <Button type="submit" variant="primary" disabled={!title.trim()} icon={<Plus size={20} aria-hidden />} aria-label="Dodaj zadanie" className="w-tap-lg px-0" />
    </form>
  );
}

/** To-do lists of one scope (office or a construction site). */
export function ScopeTasks({ scopeId }: { scopeId: string }) {
  const d = useData();
  const forms = useForms();
  const lists = listsOf(d, scopeId);
  const [sel, setSel] = useState<string>("all");
  const selected = lists.find((l) => l.id === sel);
  const tasks = d.tasks.filter((t) => t.scopeId === scopeId && (!selected || t.listId === selected.id));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Chips
            label="Listy"
            value={selected ? sel : "all"}
            onChange={setSel}
            options={[{ value: "all", label: "Wszystkie" }, ...lists.map((l) => ({ value: l.id, label: l.name }))]}
          />
        </div>
        {selected && (
          <IconButton label="Edytuj listę" onClick={() => forms.open({ kind: "list", list: selected })}>
            <Pencil size={18} aria-hidden />
          </IconButton>
        )}
        <IconButton label="Nowa lista" onClick={() => forms.open({ kind: "list", defaults: { scopeId }, onCreated: setSel })}>
          <Plus size={20} aria-hidden />
        </IconButton>
      </div>
      <InlineAdd scopeId={scopeId} listId={selected?.id ?? lists[0]?.id} />
      {selected || lists.length <= 1 ? (
        <TaskGroup tasks={tasks} showScope={false} emptyText="Brak otwartych zadań." />
      ) : (
        lists.map((l) => <ListBlock key={l.id} listId={l.id} name={l.name} tasks={tasks.filter((t) => t.listId === l.id)} onOpen={() => setSel(l.id)} />)
      )}
    </div>
  );
}

function ListBlock({ listId, name, tasks, onOpen, emptyText = "Pusto." }: { listId: string; name: string; tasks: Task[]; onOpen?: () => void; emptyText?: string }) {
  const d = useData();
  const forms = useForms();
  const list = d.taskLists.find((l) => l.id === listId)!;
  const open = tasks.filter((t) => !t.done).length;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <h3 className="min-w-0">
          <button type="button" className="min-h-tap min-w-tap truncate text-left text-base font-bold hover:underline" onClick={onOpen ?? (() => forms.open({ kind: "list", list }))}>
            {name}
          </button>
        </h3>
        <span className="rounded-full bg-surface-3 px-2 text-sm font-semibold tabular-nums text-muted" aria-label={`${open} otwartych`}>
          {open}
        </span>
        <span className="flex-1" />
        <IconButton label={`Dodaj zadanie do: ${name}`} onClick={() => forms.open({ kind: "task", defaults: { scopeId: list.scopeId, listId } })}>
          <Plus size={20} aria-hidden />
        </IconButton>
      </div>
      <TaskGroup tasks={tasks} showScope={false} emptyText={emptyText} />
    </div>
  );
}

/** All lists across office and sites, grouped by scope (the group header carries the color – rows don't repeat it). */
export function AllTasks({ scopeIds }: { scopeIds: string[] }) {
  const d = useData();
  const forms = useForms();
  const [onlyDue, setOnlyDue] = useState(false);
  const scopes = scopeIds.map((id) => scopeById(d, id)!).filter(Boolean);
  if (!scopes.length) return <EmptyState>Brak list do wyświetlenia.</EmptyState>;
  return (
    <div className="flex flex-col gap-6">
      <div className="self-start">
        <ToggleRow checked={onlyDue} onChange={setOnlyDue} label="Tylko z terminem" />
      </div>
      <div className="grid gap-8 lg:grid-cols-2 lg:items-start lg:gap-x-8">
      {scopes.map((s) => (
        <section key={s.id} className="flex min-w-0 flex-col gap-3 border-l-4 pl-3 sm:pl-4" style={{ borderColor: s.color }}>
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 truncate text-xl font-bold">{s.kind === "office" ? "Biuro" : s.name}</h2>
            <IconButton label="Nowa lista" onClick={() => forms.open({ kind: "list", defaults: { scopeId: s.id } })}>
              <Plus size={20} aria-hidden />
            </IconButton>
          </div>
          {listsOf(d, s.id).map((l) => (
            <ListBlock key={l.id} listId={l.id} name={l.name} emptyText="" tasks={d.tasks.filter((t) => t.listId === l.id && (!onlyDue || t.dueDate))} />
          ))}
        </section>
      ))}
      </div>
    </div>
  );
}
