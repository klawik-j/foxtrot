import clsx from "clsx";
import { CalendarClock, CheckSquare, HardHat } from "lucide-react";
import type { Scope } from "@el/shared";
import { visitStatusLabel } from "@el/shared";
import { DueBadge, ListRow, ScopeTag } from "../components/ui";
import { useData } from "../lib/data";
import { dateTimeKey, isLiveScope } from "../lib/model";

export type CalItem = {
  key: string;
  id: string;
  kind: "event" | "visit" | "task";
  date: string;
  time?: string | null;
  endTime?: string | null;
  title: string;
  scope: Scope;
  done?: boolean;
  visitStatus?: "planned" | "done" | "cancelled";
};

export function useCalendarItems({ scopeIds, showTasks = true }: { scopeIds?: string[]; showTasks?: boolean }) {
  const d = useData();
  const allowed = (id: string) => {
    const s = d.scopes.find((x) => x.id === id);
    if (!s) return undefined;
    if (scopeIds) return scopeIds.includes(id) ? s : undefined;
    return isLiveScope(s) ? s : undefined;
  };
  const items: CalItem[] = [];
  for (const e of d.events) {
    const scope = allowed(e.scopeId);
    if (scope) items.push({ key: `e${e.id}`, id: e.id, kind: "event", date: e.date, time: e.startTime, endTime: e.endTime, title: e.title, scope });
  }
  for (const v of d.visits) {
    const scope = allowed(v.scopeId);
    if (scope) items.push({ key: `v${v.id}`, id: v.id, kind: "visit", date: v.date, time: v.time, title: v.title, scope, visitStatus: v.status });
  }
  if (showTasks)
    for (const t of d.tasks) {
      const scope = allowed(t.scopeId);
      if (scope && t.dueDate && t.showInCalendar && !t.done) items.push({ key: `t${t.id}`, id: t.id, kind: "task", date: t.dueDate, time: t.dueTime, title: t.title, scope, done: t.done });
    }
  return items.sort((a, b) => dateTimeKey(a.date, a.time).localeCompare(dateTimeKey(b.date, b.time)));
}

export const kindIcon = { event: CalendarClock, visit: HardHat, task: CheckSquare };
export const kindLabel = { event: "Spotkanie", visit: "Wizyta", task: "Termin zadania" };

/** Visits are real links (`to`); events and tasks open their form via `onOpen`. */
export function AgendaItem({ item, onOpen, to }: { item: CalItem; onOpen: () => void; to?: string }) {
  const Icon = kindIcon[item.kind];
  return (
    <ListRow
      stripe={item.scope.color}
      to={to}
      onClick={onOpen}
      editHint={false}
      muted={item.visitStatus === "cancelled"}
      leading={
        <div className="w-12 shrink-0 text-center text-base font-bold tabular-nums leading-tight">
          {item.time ?? <span className="block text-xs font-medium text-muted">{item.kind === "task" ? "termin" : "cały dzień"}</span>}
        </div>
      }
      title={
        <span className={clsx(item.visitStatus === "cancelled" && "line-through")}>
          <Icon size={16} className="mr-1.5 inline -translate-y-px text-muted" aria-label={kindLabel[item.kind]} />
          {item.kind === "visit" ? `Wizyta: ${item.title}` : item.title}
        </span>
      }
      meta={
        <>
          <ScopeTag scope={item.scope} />
          {item.endTime && <span>do {item.endTime}</span>}
          {item.visitStatus && item.visitStatus !== "planned" && <span>{visitStatusLabel[item.visitStatus]}</span>}
          {item.kind === "task" && <DueBadge date={item.date} done={item.done} />}
        </>
      }
    />
  );
}
