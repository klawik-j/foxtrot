import { AlertCircle, Briefcase, CalendarDays, HardHat, ListTodo } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { EmptyState, Section, ShowMore } from "../components/ui";
import { useData } from "../lib/data";
import { addDaysISO, fmtDateLong, plural, today } from "../lib/dates";
import { invoiceOverdue, liveScopeIds, liveScopes, officeOf, openDefects } from "../lib/model";
import { AgendaItem, useCalendarItems } from "../features/calendarItems";
import { useForms } from "../features/forms";
import { TaskRow } from "../features/Tasks";
import { WaitingRow } from "../features/Waiting";
import { DefectRow } from "../features/Defects";
import { InvoiceRow } from "../features/Invoices";

function Tile({ to, title, color, icon: Icon, info, alert }: { to: string; title: string; color: string; icon: typeof Briefcase; info: string; alert?: string | false }) {
  return (
    <Link
      to={to}
      className="relative flex min-h-tap-lg items-center gap-3 overflow-hidden rounded-card border border-line bg-surface py-3 pl-4 pr-3 shadow-raise transition-[background-color,border-color] duration-150 hover:border-line-strong hover:bg-surface-2 sm:flex-col sm:items-start sm:gap-4 sm:p-5"
    >
      <span className="absolute inset-y-0 left-0 w-1.5 sm:inset-x-0 sm:bottom-auto sm:h-1.5 sm:w-auto" style={{ background: color }} aria-hidden />
      <Icon size={24} className="shrink-0 text-fg" aria-hidden />
      <div className="min-w-0">
        <div className="text-lg font-bold leading-tight sm:text-xl">{title}</div>
        <div className={alert ? "text-sm font-semibold text-danger" : "text-sm text-muted"}>{alert || info}</div>
      </div>
    </Link>
  );
}

export function HomePage() {
  const d = useData();
  const forms = useForms();
  const t = today();
  const week = addDaysISO(t, 7);
  const office = officeOf(d);
  const live = liveScopeIds(d);
  const sites = liveScopes(d).filter((s) => s.kind === "site");
  const items = useCalendarItems({ showTasks: false });

  const openTasks = d.tasks.filter((x) => !x.done && live.has(x.scopeId));
  const openDefectsAll = d.defects.filter((x) => live.has(x.scopeId) && x.status !== "closed");
  const openWaiting = d.waiting.filter((x) => live.has(x.scopeId) && !x.done);
  const liveInvoices = d.invoices.filter((i) => live.has(i.scopeId));

  // Today: meetings/visits + tasks due today
  const todayItems = items.filter((i) => i.date === t);
  const todayTasks = openTasks.filter((x) => x.dueDate === t);

  // Overdue: everything past its deadline, in one place
  type Entry = { key: string; date: string; node: ReactNode };
  const overdue: Entry[] = [
    ...openTasks.filter((x) => x.dueDate && x.dueDate < t).map((x) => ({ key: x.id, date: x.dueDate!, node: <TaskRow key={x.id} task={x} /> })),
    ...openDefectsAll.filter((x) => x.dueDate && x.dueDate < t).map((x) => ({ key: x.id, date: x.dueDate!, node: <DefectRow key={x.id} defect={x} showScope /> })),
    ...openWaiting.filter((x) => x.dueDate && x.dueDate < t).map((x) => ({ key: x.id, date: x.dueDate!, node: <WaitingRow key={x.id} item={x} showScope /> })),
    ...liveInvoices.filter(invoiceOverdue).map((x) => ({ key: x.id, date: x.paymentDue!, node: <InvoiceRow key={x.id} invoice={x} showScope /> })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  // Upcoming 7 days (excluding today)
  const upcoming: Entry[] = [
    ...openTasks.filter((x) => x.dueDate && x.dueDate > t && x.dueDate <= week).map((x) => ({ key: x.id, date: x.dueDate!, node: <TaskRow key={x.id} task={x} /> })),
    ...openDefectsAll
      .filter((x) => x.dueDate && x.dueDate >= t && x.dueDate <= week)
      .map((x) => ({ key: x.id, date: x.dueDate!, node: <DefectRow key={x.id} defect={x} showScope /> })),
    ...openWaiting
      .filter((x) => x.dueDate && x.dueDate >= t && x.dueDate <= week)
      .map((x) => ({ key: x.id, date: x.dueDate!, node: <WaitingRow key={x.id} item={x} showScope /> })),
    ...liveInvoices
      .filter((x) => x.status === "planned" && x.plannedDate && x.plannedDate <= addDaysISO(t, 2))
      .map((x) => ({ key: x.id, date: x.plannedDate!, node: <InvoiceRow key={x.id} invoice={x} showScope /> })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const officeOpen = openTasks.filter((x) => x.scopeId === office.id);
  const siteDefects = sites.reduce((n, s) => n + openDefects(d, s.id).length, 0);
  const weekItems = items.filter((i) => i.date > t && i.date <= week).length;

  return (
    <div className="flex flex-col gap-8 lg:gap-10">
      <div>
        <p className="text-base font-medium first-letter:uppercase text-muted">{fmtDateLong(t)}</p>
        <h1 className="mt-1 text-3xl font-extrabold leading-none tracking-tight sm:text-4xl">Dzień dobry, {d.user.name}</h1>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <Tile to={`/s/${office.id}`} title="Biuro" color={office.color} icon={Briefcase} info={plural(officeOpen.length, "zadanie", "zadania", "zadań")} />
        <Tile
          to="/inspektor"
          title="Inspektor"
          color="var(--color-status-closed)"
          icon={HardHat}
          info={plural(sites.length, "budowa", "budowy", "budów")}
          alert={siteDefects > 0 && plural(siteDefects, "otwarta usterka", "otwarte usterki", "otwartych usterek")}
        />
        <Tile
          to="/kalendarz"
          title="Kalendarz"
          color="var(--color-status-info)"
          icon={CalendarDays}
          info={weekItems ? `${plural(weekItems, "wpis", "wpisy", "wpisów")} w 7 dni` : "pusty tydzień"}
        />
        <Tile to="/zadania" title="Listy to do" color="var(--color-accent)" icon={ListTodo} info={plural(openTasks.length, "otwarte", "otwarte", "otwartych")} />
      </div>

      <div className="grid gap-8 lg:grid-cols-2 lg:items-start lg:gap-x-10">
        <div className="flex flex-col gap-8">
          {overdue.length > 0 && (
            <Section
              title={
                <span className="flex items-center gap-2 text-danger">
                  <AlertCircle size={20} aria-hidden /> Zaległe ({overdue.length})
                </span>
              }
            >
              <ShowMore items={overdue.map((e) => e.node)} limit={4} />
            </Section>
          )}

          <Section title="Dzisiaj">
            {todayItems.length === 0 && todayTasks.length === 0 && <EmptyState>Na dziś nic nie zaplanowano.</EmptyState>}
            {todayItems.map((i) => (
              <AgendaItem
                key={i.key}
                item={i}
                to={i.kind === "visit" ? `/s/${i.scope.id}/wizyty/${i.id}` : undefined}
                onOpen={() => i.kind !== "visit" && forms.open({ kind: "event", event: d.events.find((e) => e.id === i.id) })}
              />
            ))}
            {todayTasks.map((x) => (
              <TaskRow key={x.id} task={x} />
            ))}
          </Section>
        </div>
        <Section title="Najbliższe 7 dni">
          {upcoming.length === 0 ? <EmptyState>Brak terminów w tym tygodniu.</EmptyState> : <ShowMore items={upcoming.map((e) => e.node)} limit={5} />}
        </Section>
      </div>
    </div>
  );
}
