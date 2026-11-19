import type { AppData, Defect, Scope, Task, Visit } from "@el/shared";
import { toISODate, today } from "./dates";

export const isLiveScope = (s: Scope) => !s.deletedAt && (s.kind === "office" || s.status !== "completed");
export const officeOf = (d: AppData) => d.scopes.find((s) => s.kind === "office")!;
export const scopeById = (d: AppData, id?: string | null) => d.scopes.find((s) => s.id === id);
export const liveScopes = (d: AppData) => sortScopes(d.scopes.filter(isLiveScope));
export const liveScopeIds = (d: AppData) => new Set(liveScopes(d).map((s) => s.id));

export function sortScopes(scopes: Scope[]) {
  return [...scopes].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "office" ? -1 : 1;
    return a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, "pl");
  });
}

export const dateTimeKey = (date?: string | null, time?: string | null) => `${date ?? "9999-99-99"}T${time ?? "99:99"}`;

export const listsOf = (d: AppData, scopeId: string) =>
  d.taskLists.filter((l) => l.scopeId === scopeId).sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));

export function sortTasks(tasks: Task[]) {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    if (a.done && b.done) return (b.doneAt ?? "").localeCompare(a.doneAt ?? "");
    return dateTimeKey(a.dueDate, a.dueTime).localeCompare(dateTimeKey(b.dueDate, b.dueTime)) || a.createdAt.localeCompare(b.createdAt);
  });
}

export function plannedVisits(d: AppData, scopeId: string, from = today()) {
  return d.visits
    .filter((v) => v.scopeId === scopeId && v.status === "planned" && v.date >= from)
    .sort((a, b) => dateTimeKey(a.date, a.time).localeCompare(dateTimeKey(b.date, b.time)));
}

export const nextVisitOf = (d: AppData, scopeId: string) => plannedVisits(d, scopeId)[0];

export function pastVisits(d: AppData, scopeId: string) {
  return d.visits
    .filter((v) => v.scopeId === scopeId && (v.status !== "planned" || v.date < today()))
    .sort((a, b) => dateTimeKey(b.date, b.time).localeCompare(dateTimeKey(a.date, a.time)));
}

export const openDefects = (d: AppData, scopeId: string) =>
  d.defects
    .filter((x) => x.scopeId === scopeId && x.status !== "closed")
    .sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));

export const defectsOfVisit = (d: AppData, visitId: string) => d.defects.filter((x) => x.visitId === visitId);

/** Defects that were not created at this visit but are still open (or were handled at this visit). */
export function carriedDefects(d: AppData, visit: Visit) {
  const handledHere = new Set(d.defectEvents.filter((e) => e.visitId === visit.id).map((e) => e.defectId));
  return d.defects.filter((x) => {
    if (x.scopeId !== visit.scopeId || x.visitId === visit.id) return false;
    const origin = d.visits.find((v) => v.id === x.visitId);
    if (origin && dateTimeKey(origin.date, origin.time) > dateTimeKey(visit.date, visit.time)) return false;
    // defects logged outside a visit: only carry them into visits on/after the day they were created
    if (!origin && toISODate(new Date(x.createdAt)) > visit.date) return false;
    return x.status !== "closed" || handledHere.has(x.id);
  });
}

/** Everything to prepare for a visit: tasks assigned to it (or flagged "next visit" when it is the nearest) and open defects. */
export function visitPreparation(d: AppData, visit: Visit) {
  const nearest = nextVisitOf(d, visit.scopeId);
  const tasks = d.tasks.filter(
    (t) => t.scopeId === visit.scopeId && !t.done && (t.visitId === visit.id || (!t.visitId && t.nextVisit && nearest?.id === visit.id)),
  );
  const defects = openDefects(d, visit.scopeId).filter((x) => x.visitId !== visit.id);
  return { tasks, defects };
}

export function defectLocationOptions(d: AppData, scopeId: string) {
  const pick = (k: keyof Pick<Defect, "building" | "floor" | "unit" | "spot">) =>
    [...new Set(d.defects.filter((x) => x.scopeId === scopeId).map((x) => x[k]).filter(Boolean) as string[])].sort();
  return { building: pick("building"), floor: pick("floor"), unit: pick("unit"), spot: pick("spot") };
}

export const defectLocation = (x: Pick<Defect, "building" | "floor" | "unit" | "spot">) =>
  [x.building && `bud. ${x.building}`, x.floor && `piętro ${x.floor}`, x.unit && `lokal ${x.unit}`, x.spot].filter(Boolean).join(" → ");

export function siteSummary(d: AppData, scopeId: string) {
  const t = today();
  const defects = openDefects(d, scopeId);
  return {
    next: nextVisitOf(d, scopeId),
    last: pastVisits(d, scopeId).find((v) => v.status === "done"),
    openDefects: defects.length,
    toCheck: defects.filter((x) => x.status === "to_check").length,
    overdueDefects: defects.filter((x) => x.dueDate && x.dueDate < t).length,
    openTasks: d.tasks.filter((x) => x.scopeId === scopeId && !x.done).length,
    overdueTasks: d.tasks.filter((x) => x.scopeId === scopeId && !x.done && x.dueDate && x.dueDate < t).length,
    waiting: d.waiting.filter((x) => x.scopeId === scopeId && !x.done).length,
    invoicesOverdue: d.invoices.filter((x) => x.scopeId === scopeId && x.status === "issued" && x.paymentDue && x.paymentDue < t).length,
  };
}

export const invoiceOverdue = (i: { status: string; paymentDue?: string | null }) => i.status === "issued" && !!i.paymentDue && i.paymentDue < today();
