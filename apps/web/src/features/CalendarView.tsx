import clsx from "clsx";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { pl } from "date-fns/locale";
import { CheckSquare, ChevronLeft, ChevronRight, HardHat } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, DisclosureButton, EmptyState, IconButton } from "../components/ui";
import { DayAgenda } from "./DaySheet";
import { useData } from "../lib/data";
import { addDaysISO, fmtDateLong, fmtDayShort, toISODate, today } from "../lib/dates";
import { useForms } from "./forms";
import { AgendaItem, useCalendarItems, type CalItem } from "./calendarItems";

const WEEKDAYS = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];
const visitUrl = (i: CalItem) => `/s/${i.scope.id}/wizyty/${i.id}`;

export function CalendarView({ scopeIds, showTasks = true }: { scopeIds?: string[]; showTasks?: boolean }) {
  const d = useData();
  const forms = useForms();
  const nav = useNavigate();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [mode, setMode] = useState<"month" | "list">(() => (localStorage.getItem("cal-mode") as "month" | "list") || "month");
  const items = useCalendarItems({ scopeIds, showTasks });
  const t = today();

  const openItem = (i: CalItem) => {
    if (i.kind === "visit") nav(visitUrl(i));
    else if (i.kind === "event") forms.open({ kind: "event", event: d.events.find((e) => e.id === i.id) });
    else forms.open({ kind: "task", task: d.tasks.find((x) => x.id === i.id) });
  };
  const [selected, setSelected] = useState(t);
  // Phones and desktop: the selected day is listed next to / below the grid. Tablets: open the day sheet.
  const openDay = (date: string) => {
    if (window.matchMedia("(min-width: 640px) and (max-width: 1023.98px)").matches) forms.open({ kind: "day", date, scopeIds });
    else setSelected(date);
  };

  const days = eachDayOfInterval({ start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }), end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }) });
  const byDate = new Map<string, CalItem[]>();
  for (const i of items) byDate.set(i.date, [...(byDate.get(i.date) ?? []), i]);

  const setModeP = (m: "month" | "list") => {
    setMode(m);
    localStorage.setItem("cal-mode", m);
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        {mode === "month" ? (
          <div className="flex items-center gap-1">
            <IconButton label="Poprzedni miesiąc" onClick={() => setMonth(addMonths(month, -1))}>
              <ChevronLeft size={22} aria-hidden />
            </IconButton>
            <h2 className="min-w-32 text-center text-lg font-bold first-letter:uppercase sm:min-w-40 sm:text-xl" aria-live="polite">
              {format(month, "LLLL yyyy", { locale: pl })}
            </h2>
            <IconButton label="Następny miesiąc" onClick={() => setMonth(addMonths(month, 1))}>
              <ChevronRight size={22} aria-hidden />
            </IconButton>
            {!(isSameMonth(month, new Date()) && selected === t) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setMonth(startOfMonth(new Date()));
                  setSelected(t);
                }}
              >
                Dziś
              </Button>
            )}
          </div>
        ) : (
          <h2 className="text-lg font-bold sm:text-xl">Nadchodzące</h2>
        )}
        <div className="ml-auto flex shrink-0 rounded-full border border-line bg-surface p-1" role="group" aria-label="Widok">
          {(["month", "list"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={mode === m}
              onClick={() => setModeP(m)}
              className={clsx("min-h-tap rounded-full px-4 text-sm font-semibold transition-[background-color,color] duration-150", mode === m ? "bg-fg text-bg" : "text-muted hover:text-fg")}
            >
              {m === "month" ? "Miesiąc" : "Lista"}
            </button>
          ))}
        </div>
      </div>

      {mode === "month" ? (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="overflow-hidden rounded-card border border-line bg-surface shadow-raise">
            <div className="grid grid-cols-7 border-b border-line bg-surface-2 text-center text-sm font-semibold text-muted" aria-hidden>
              {WEEKDAYS.map((w) => (
                <div key={w} className="py-2">
                  {w}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((day) => {
                const iso = toISODate(day);
                const list = byDate.get(iso) ?? [];
                const inMonth = isSameMonth(day, month);
                const isSel = iso === selected;
                return (
                  <div
                    key={iso}
                    className={clsx(
                      "relative flex min-h-14 flex-col items-center gap-1 border-b border-r border-line/70 p-1 transition-[background-color] duration-150 hover:bg-surface-2 sm:min-h-28 sm:items-stretch sm:p-1.5",
                      !inMonth && "bg-surface-2/60 text-muted",
                      isSel && "bg-surface-3 sm:bg-transparent lg:bg-surface-3",
                    )}
                  >
                    {/* Stretched day button: whole cell is the target; event buttons sit above it. */}
                    <button
                      type="button"
                      onClick={() => openDay(iso)}
                      aria-label={`${fmtDateLong(iso)}${list.length ? `, wpisów: ${list.length}` : ""}`}
                      aria-pressed={isSel}
                      className="absolute inset-0 outline-offset-[-2px]"
                    />
                    <span
                      className={clsx(
                        "pointer-events-none relative flex size-8 items-center justify-center rounded-full text-base font-semibold tabular-nums sm:size-7 sm:self-start sm:text-sm",
                        iso === t && "bg-accent text-on-accent",
                        isSel && iso !== t && "ring-2 ring-fg sm:ring-0 lg:ring-2",
                      )}
                    >
                      {day.getDate()}
                    </span>
                    <div className="pointer-events-none relative flex flex-wrap justify-center gap-1 sm:hidden" aria-hidden>
                      {list.slice(0, 4).map((i) => (
                        <span key={i.key} className="size-1.5 rounded-full" style={{ background: i.scope.color }} />
                      ))}
                    </div>
                    <div className="pointer-events-none relative hidden flex-col gap-1 sm:flex">
                      {list.slice(0, 3).map((i) => {
                        const Icon = i.kind === "visit" ? HardHat : i.kind === "task" ? CheckSquare : null;
                        return (
                          <button
                            key={i.key}
                            type="button"
                            onClick={() => openItem(i)}
                            className={clsx(
                              "pointer-events-auto flex min-h-7 items-start gap-1 truncate rounded-tag px-1.5 py-0.5 text-left text-xs font-semibold leading-tight text-fg hover:brightness-95",
                              i.visitStatus === "cancelled" && "line-through opacity-70",
                            )}
                            style={{ background: `color-mix(in srgb, ${i.scope.color} ${i.kind === "task" ? 14 : 26}%, var(--color-surface))`, boxShadow: `inset 3px 0 0 ${i.scope.color}` }}
                            title={`${i.scope.name}: ${i.title}`}
                          >
                            {Icon && <Icon size={12} className="mt-px shrink-0" aria-label={i.kind === "visit" ? "Wizyta" : "Termin zadania"} />}
                            <span className="min-w-0 truncate">
                              {i.time ? <span className="tabular-nums">{i.time} </span> : null}
                              {i.title}
                            </span>
                          </button>
                        );
                      })}
                      {list.length > 3 && <span className="pointer-events-none px-1 text-xs font-medium text-muted">+{list.length - 3} więcej</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <section className="flex flex-col gap-3 sm:hidden lg:sticky lg:top-6 lg:flex" aria-label="Wybrany dzień">
            <h2 className="text-lg font-bold first-letter:uppercase">{selected === t ? `Dziś, ${fmtDayShort(selected)}` : fmtDayShort(selected)}</h2>
            <DayAgenda date={selected} scopeIds={scopeIds} showTasks={showTasks} />
          </section>
        </div>
      ) : (
        <AgendaList items={items} openItem={openItem} openDay={openDay} />
      )}
      {mode === "month" && (
        <p className="hidden items-center gap-x-4 gap-y-1 text-sm text-muted sm:flex sm:flex-wrap">
          <span>Kliknij dzień, aby dodać spotkanie, wizytę lub zadanie.</span>
          <span className="inline-flex items-center gap-1">
            <HardHat size={14} aria-hidden /> wizyta
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckSquare size={14} aria-hidden /> termin zadania
          </span>
        </p>
      )}
    </div>
  );
}

function AgendaList({ items, openItem, openDay }: { items: CalItem[]; openItem: (i: CalItem) => void; openDay: (d: string) => void }) {
  const t = today();
  const [past, setPast] = useState(false);
  const from = past ? addDaysISO(t, -60) : t;
  const visible = items.filter((i) => i.date >= from || (i.kind === "task" && i.date < t));
  const groups = new Map<string, CalItem[]>();
  for (const i of visible) groups.set(i.date, [...(groups.get(i.date) ?? []), i]);
  return (
    <div className="flex max-w-reading flex-col gap-5">
      <DisclosureButton open={past} onToggle={() => setPast(!past)}>
        Minione (60 dni)
      </DisclosureButton>
      {groups.size === 0 && <EmptyState>Brak wpisów.</EmptyState>}
      {[...groups.entries()].map(([date, list]) => (
        <section key={date} className="flex flex-col gap-2">
          <h3>
            <button
              type="button"
              onClick={() => openDay(date)}
              className={clsx("min-h-tap text-base font-bold first-letter:uppercase hover:underline", date === t ? "text-accent-ink" : date < t ? "text-muted" : "")}
            >
              {date === t ? "Dzisiaj, " : ""}
              {fmtDayShort(date)}
            </button>
          </h3>
          {list.map((i) => (
            <AgendaItem key={i.key} item={i} to={i.kind === "visit" ? visitUrl(i) : undefined} onOpen={() => i.kind !== "visit" && openItem(i)} />
          ))}
        </section>
      ))}
    </div>
  );
}
