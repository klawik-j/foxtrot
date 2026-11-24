import { HardHat, Link2, Pencil, Plus, Search, StickyNote, Wrench } from "lucide-react";
import { useState } from "react";
import type { Task } from "@el/shared";
import { Button, Checkbox, Chips, DisclosureButton, DueBadge, EmptyState, IconButton, Input, ListRow, ScopeTag } from "../components/ui";
import { ToggleRow } from "../components/formParts";
import { useData, useMutate } from "../lib/data";
import { fmtDate } from "../lib/dates";
import { listsOf, scopeById, sortTasks } from "../lib/model";
import { highlightParts, matchesAll, norm, parseQuery } from "../lib/search";
import { useForms } from "./forms";

function Highlight({ text, terms }: { text: string; terms?: string[] }) {
  if (!terms?.length) return <>{text}</>;
  return (
    <>
      {highlightParts(text, terms).map((p, i) =>
        p.hit ? (
          <mark key={i} className="rounded-sm bg-accent text-on-accent">
            {p.text}
          </mark>
        ) : (
          p.text
        ),
      )}
    </>
  );
}

/** Fragment of the notes around the first matching term. */
function notesSnippet(notes: string, terms: string[]) {
  const hay = norm(notes);
  const i = Math.min(...terms.map((t) => hay.indexOf(t)).filter((x) => x >= 0));
  if (!Number.isFinite(i)) return undefined;
  return (i > 30 ? "…" : "") + notes.slice(Math.max(0, i - 30), i + 90);
}

export function TaskRow({ task, showScope = true, inNextVisit, terms }: { task: Task; showScope?: boolean; inNextVisit?: boolean; terms?: string[] }) {
  const d = useData();
  const m = useMutate();
  const forms = useForms();
  const scope = scopeById(d, task.scopeId);
  const visit = task.visitId ? d.visits.find((v) => v.id === task.visitId) : undefined;
  const snippet = terms?.length && task.notes ? notesSnippet(task.notes, terms) : undefined;
  return (
    <ListRow
      muted={task.done}
      stripe={showScope ? scope?.color : undefined}
      onClick={() => forms.open({ kind: "task", task })}
      leading={<Checkbox checked={task.done} color={scope?.color} onChange={(v) => m.update("tasks", task.id, { done: v })} label="Wykonane" />}
      title={<span className={task.done ? "line-through" : undefined}>
          <Highlight text={task.title} terms={terms} />
        </span>
      }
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
          {snippet && (
            <span className="line-clamp-1 basis-full">
              <Highlight text={snippet} terms={terms} />
            </span>
          )}
        </>
      }
    />
  );
}

/** Keeps only tasks whose title or notes contain every search term (all tasks when there are no terms). */
const filterTasks = (tasks: Task[], terms: string[]) => (terms.length ? tasks.filter((t) => matchesAll(terms, t.title, t.notes)) : tasks);

function TaskSearch({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <form role="search" className="relative min-w-0 flex-1 basis-56" onSubmit={(e) => e.preventDefault()}>
      <Search size={20} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
      <Input
        type="search"
        inputMode="search"
        enterKeyHint="search"
        autoComplete="off"
        aria-label="Szukaj w zadaniach"
        placeholder="Szukaj w zadaniach…"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && onChange("")}
        className="pl-11"
      />
    </form>
  );
}

function SearchStatus({ count }: { count: number }) {
  return (
    <>
      <p className={count === 0 ? "sr-only" : "px-1 text-sm text-muted"} role="status" aria-live="polite">
        Znalezionych zadań: {count}
      </p>
      {count === 0 && <EmptyState icon={<Search />}>Nie znaleziono zadań. Spróbuj krótszego słowa albo innej pisowni.</EmptyState>}
    </>
  );
}

function TaskGroup({ tasks, showScope, emptyText, terms = [] }: { tasks: Task[]; showScope?: boolean; emptyText?: string; terms?: string[] }) {
  const [expanded, setShowDone] = useState(false);
  // While searching, matching completed tasks are shown without having to expand the section.
  const showDone = expanded || terms.length > 0;
  const open = sortTasks(tasks.filter((t) => !t.done));
  const done = sortTasks(tasks.filter((t) => t.done));
  return (
    <div className="flex flex-col gap-2">
      {open.length === 0 && emptyText && <p className="px-1 py-1 text-base text-muted">{emptyText}</p>}
      {open.map((t) => (
        <TaskRow key={t.id} task={t} showScope={showScope} terms={terms} />
      ))}
      {done.length > 0 && terms.length === 0 && (
        <DisclosureButton open={showDone} onToggle={() => setShowDone(!showDone)}>
          Wykonane ({done.length})
        </DisclosureButton>
      )}
      {showDone && done.map((t) => <TaskRow key={t.id} task={t} showScope={showScope} terms={terms} />)}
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
  const [q, setQ] = useState("");
  const terms = parseQuery(q);
  const selected = lists.find((l) => l.id === sel);
  const tasks = filterTasks(
    d.tasks.filter((t) => t.scopeId === scopeId && (!selected || t.listId === selected.id)),
    terms,
  );
  const shownLists = terms.length ? lists.filter((l) => tasks.some((t) => t.listId === l.id)) : lists;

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
      <TaskSearch value={q} onChange={setQ} />
      {terms.length > 0 && <SearchStatus count={tasks.length} />}
      {terms.length === 0 && <InlineAdd scopeId={scopeId} listId={selected?.id ?? lists[0]?.id} />}
      {terms.length > 0 && tasks.length === 0 ? null : selected || lists.length <= 1 ? (
        <TaskGroup tasks={tasks} showScope={false} emptyText="Brak otwartych zadań." terms={terms} />
      ) : (
        shownLists.map((l) => <ListBlock key={l.id} listId={l.id} name={l.name} tasks={tasks.filter((t) => t.listId === l.id)} onOpen={() => setSel(l.id)} terms={terms} />)
      )}
    </div>
  );
}

function ListBlock({
  listId,
  name,
  tasks,
  onOpen,
  emptyText = "Pusto.",
  terms,
}: {
  listId: string;
  name: string;
  tasks: Task[];
  onOpen?: () => void;
  emptyText?: string;
  terms?: string[];
}) {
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
      <TaskGroup tasks={tasks} showScope={false} emptyText={terms?.length ? "" : emptyText} terms={terms} />
    </div>
  );
}

/** All lists across office and sites, grouped by scope (the group header carries the color – rows don't repeat it). */
export function AllTasks({ scopeIds }: { scopeIds: string[] }) {
  const d = useData();
  const forms = useForms();
  const [onlyDue, setOnlyDue] = useState(false);
  const [q, setQ] = useState("");
  const terms = parseQuery(q);
  const scopes = scopeIds.map((id) => scopeById(d, id)!).filter(Boolean);
  if (!scopes.length) return <EmptyState>Brak list do wyświetlenia.</EmptyState>;
  const tasks = filterTasks(
    d.tasks.filter((t) => scopeIds.includes(t.scopeId) && (!onlyDue || t.dueDate)),
    terms,
  );
  const listsWithTasks = (scopeId: string) => listsOf(d, scopeId).filter((l) => !terms.length || tasks.some((t) => t.listId === l.id));
  const shownScopes = terms.length ? scopes.filter((s) => listsWithTasks(s.id).length > 0) : scopes;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <TaskSearch value={q} onChange={setQ} />
        <ToggleRow checked={onlyDue} onChange={setOnlyDue} label="Tylko z terminem" />
      </div>
      {terms.length > 0 && <SearchStatus count={tasks.length} />}
      <div className="grid gap-8 lg:grid-cols-2 lg:items-start lg:gap-x-8">
      {shownScopes.map((s) => (
        <section key={s.id} className="flex min-w-0 flex-col gap-3 border-l-4 pl-3 sm:pl-4" style={{ borderColor: s.color }}>
          <div className="flex items-center gap-2">
            <h2 className="min-w-0 flex-1 truncate text-xl font-bold">{s.kind === "office" ? "Biuro" : s.name}</h2>
            <IconButton label="Nowa lista" onClick={() => forms.open({ kind: "list", defaults: { scopeId: s.id } })}>
              <Plus size={20} aria-hidden />
            </IconButton>
          </div>
          {listsWithTasks(s.id).map((l) => (
            <ListBlock key={l.id} listId={l.id} name={l.name} emptyText="" tasks={tasks.filter((t) => t.listId === l.id)} terms={terms} />
          ))}
        </section>
      ))}
      </div>
    </div>
  );
}
