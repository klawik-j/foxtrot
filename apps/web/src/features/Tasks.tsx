import { ChevronDown, ChevronRight, HardHat, Link2, Pencil, Plus, StickyNote, Wrench } from "lucide-react";
import { useState } from "react";
import type { Task } from "@el/shared";
import { Button, Checkbox, Chips, DueBadge, EmptyState, IconButton, Input, ListRow, ScopeTag } from "../components/ui";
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
      title={<span className={task.done ? "text-muted line-through" : undefined}>{task.title}</span>}
      meta={
        <>
          <DueBadge date={task.dueDate} done={task.done} />
          {task.dueTime && <span>{task.dueTime}</span>}
          {showScope && <ScopeTag scope={scope} />}
          {task.nextVisit && !task.done && !visit && !inNextVisit && (
            <span className="inline-flex items-center gap-1 text-sky-300" title="Na następną wizytę">
              <HardHat size={13} /> następna wizyta
            </span>
          )}
          {visit && (
            <span className="inline-flex items-center gap-1">
              <Link2 size={12} /> wizyta {fmtDate(visit.date)}
            </span>
          )}
          {task.defectId && (
            <span className="inline-flex items-center gap-1 text-red-300" title="Powiązana usterka">
              <Wrench size={12} /> usterka
            </span>
          )}
          {task.notes && <StickyNote size={12} aria-label="Ma notatkę" />}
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
    <div className="flex flex-col gap-1.5">
      {open.length === 0 && emptyText && <p className="px-1 py-1 text-sm text-muted">{emptyText}</p>}
      {open.map((t) => (
        <TaskRow key={t.id} task={t} showScope={showScope} />
      ))}
      {done.length > 0 && (
        <button className="flex items-center gap-1 self-start px-1 py-1 text-xs font-medium text-muted hover:text-fg" onClick={() => setShowDone(!showDone)}>
          {showDone ? <ChevronDown size={14} /> : <ChevronRight size={14} />} Wykonane ({done.length})
        </button>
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
      className="flex gap-2"
      onSubmit={(e) => {
        e.preventDefault();
        add();
      }}
    >
      <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Dodaj zadanie…" className="flex-1" />
      {title.trim() && <Input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-[9.5rem] shrink-0" aria-label="Termin" title="Do kiedy" />}
      <Button type="submit" variant="primary" disabled={!title.trim()} icon={<Plus size={18} />} aria-label="Dodaj" />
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
            value={selected ? sel : "all"}
            onChange={setSel}
            options={[{ value: "all", label: "Wszystkie" }, ...lists.map((l) => ({ value: l.id, label: l.name }))]}
          />
        </div>
        {selected && (
          <IconButton label="Edytuj listę" onClick={() => forms.open({ kind: "list", list: selected })}>
            <Pencil size={16} />
          </IconButton>
        )}
        <IconButton label="Nowa lista" onClick={() => forms.open({ kind: "list", defaults: { scopeId }, onCreated: setSel })}>
          <Plus size={18} />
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
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-1">
        <button className="text-sm font-semibold hover:underline" onClick={onOpen ?? (() => forms.open({ kind: "list", list }))}>
          {name}
        </button>
        <span className="text-xs text-muted">· {open}</span>
        <span className="flex-1" />
        <IconButton label="Dodaj zadanie" className="h-8 w-8" onClick={() => forms.open({ kind: "task", defaults: { scopeId: list.scopeId, listId } })}>
          <Plus size={16} />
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
    <div className="flex flex-col gap-7">
      <label className="flex items-center gap-2 self-start text-sm text-muted">
        <input type="checkbox" checked={onlyDue} onChange={(e) => setOnlyDue(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
        Tylko z terminem
      </label>
      {scopes.map((s) => (
        <section key={s.id} className="flex flex-col gap-3 border-l-4 pl-3" style={{ borderColor: s.color }}>
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 truncate text-lg font-bold">{s.kind === "office" ? "Biuro" : s.name}</h2>
            <IconButton label="Nowa lista" onClick={() => forms.open({ kind: "list", defaults: { scopeId: s.id } })}>
              <Plus size={18} />
            </IconButton>
          </div>
          {listsOf(d, s.id).map((l) => (
            <ListBlock key={l.id} listId={l.id} name={l.name} emptyText="" tasks={d.tasks.filter((t) => t.listId === l.id && (!onlyDue || t.dueDate))} />
          ))}
        </section>
      ))}
    </div>
  );
}
