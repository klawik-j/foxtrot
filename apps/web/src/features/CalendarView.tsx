import clsx from "clsx";
import { addMonths, eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, startOfMonth, startOfWeek } from "date-fns";
import { pl } from "date-fns/locale";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, IconButton } from "../components/ui";
import { DayAgenda } from "./DaySheet";
import { useData } from "../lib/data";
import { addDaysISO, fmtDayShort, toISODate, today } from "../lib/dates";
import { useForms } from "./forms";
import { AgendaItem, useCalendarItems, type CalItem } from "./calendarItems";

const WEEKDAYS = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];

export function CalendarView({ scopeIds, showTasks = true }: { scopeIds?: string[]; showTasks?: boolean }) {
  const d = useData();
  const forms = useForms();
  const nav = useNavigate();
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [mode, setMode] = useState<"month" | "list">(() => (localStorage.getItem("cal-mode") as "month" | "list") || "month");
  const items = useCalendarItems({ scopeIds, showTasks });
  const t = today();

  const openItem = (i: CalItem) => {
    if (i.kind === "visit") nav(`/s/${i.scope.id}/wizyty/${i.id}`);
    else if (i.kind === "event") forms.open({ kind: "event", event: d.events.find((e) => e.id === i.id) });
    else forms.open({ kind: "task", task: d.tasks.find((x) => x.id === i.id) });
  };
  const [selected, setSelected] = useState(t);
  // Phones: tapping a day selects it and shows its entries below the grid. Larger screens: open the day sheet.
  const openDay = (date: string) => {
    if (window.matchMedia("(min-width: 640px)").matches) forms.open({ kind: "day", date, scopeIds });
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
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        {mode === "month" ? (
          <>
            <IconButton label="Poprzedni miesiąc" onClick={() => setMonth(addMonths(month, -1))}>
              <ChevronLeft />
            </IconButton>
            <span className="min-w-0 text-center text-sm font-semibold capitalize sm:min-w-32 sm:text-base">{format(month, "LLLL yyyy", { locale: pl })}</span>
            <IconButton label="Następny miesiąc" onClick={() => setMonth(addMonths(month, 1))}>
              <ChevronRight />
            </IconButton>
            <Button
              size="sm"
              variant="ghost"
              className={clsx("px-2", isSameMonth(month, new Date()) && selected === t && "invisible")}
              onClick={() => {
                setMonth(startOfMonth(new Date()));
                setSelected(t);
              }}
            >
              Dziś
            </Button>
          </>
        ) : (
          <span className="font-semibold">Nadchodzące</span>
        )}
        <div className="ml-auto flex shrink-0 rounded-full bg-surface-2 p-0.5 text-xs sm:text-sm">
          {(["month", "list"] as const).map((m) => (
            <button key={m} onClick={() => setModeP(m)} className={clsx("rounded-full px-2.5 py-1.5 font-medium sm:px-3", mode === m ? "bg-fg text-bg" : "text-muted")}>
              {m === "month" ? "Miesiąc" : "Lista"}
            </button>
          ))}
        </div>
      </div>

      {mode === "month" ? (
        <div className="overflow-hidden rounded-2xl border border-line">
          <div className="grid grid-cols-7 border-b border-line bg-surface-2 text-center text-xs font-semibold text-muted">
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
              return (
                <div
                  key={iso}
                  role="button"
                  tabIndex={0}
                  onClick={() => openDay(iso)}
                  onKeyDown={(e) => e.key === "Enter" && openDay(iso)}
                  className={clsx(
                    "flex min-h-14 cursor-pointer flex-col items-center gap-1 border-b border-r border-line/60 p-1 transition hover:bg-surface-2 sm:min-h-28 sm:items-stretch sm:p-1.5",
                    !inMonth && "bg-black/20 text-muted/50",
                    iso === selected && "bg-surface-2 sm:bg-transparent",
                  )}
                >
                  <span
                    className={clsx(
                      "flex h-7 w-7 items-center justify-center rounded-full text-sm font-semibold sm:h-6 sm:w-6 sm:self-start sm:text-xs",
                      iso === t && "bg-accent text-black",
                      iso === selected && iso !== t && "ring-1 ring-fg sm:ring-0",
                    )}
                  >
                    {day.getDate()}
                  </span>
                  <div className="flex flex-wrap justify-center gap-0.5 sm:hidden">
                    {list.slice(0, 4).map((i) => (
                      <span key={i.key} className="h-1.5 w-1.5 rounded-full" style={{ background: i.scope.color }} />
                    ))}
                  </div>
                  <div className="hidden flex-col gap-0.5 sm:flex">
                    {list.slice(0, 3).map((i) => (
                      <button
                        key={i.key}
                        onClick={(e) => {
                          e.stopPropagation();
                          openItem(i);
                        }}
                        className={clsx("truncate rounded px-1 py-0.5 text-left text-[10px] font-semibold leading-tight text-black/85 sm:text-xs", i.kind === "task" && "opacity-80 ring-1 ring-inset ring-black/30", i.visitStatus === "cancelled" && "line-through opacity-60")}
                        style={{ background: i.scope.color }}
                        title={`${i.scope.name}: ${i.title}`}
                      >
                        <span className="hidden sm:inline">{i.time ? `${i.time} ` : ""}</span>
                        {i.kind === "visit" ? "⚑ " : i.kind === "task" ? "☐ " : ""}
                        {i.title}
                        <span className="hidden truncate text-[10px] font-medium opacity-75 sm:block">{i.scope.kind === "office" ? "Biuro" : i.scope.name}</span>
                      </button>
                    ))}
                    {list.length > 3 && <span className="px-1 text-[10px] text-muted">+{list.length - 3} więcej</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <AgendaList items={items} openItem={openItem} openDay={openDay} />
      )}
      {mode === "month" && (
        <div className="flex flex-col gap-2 sm:hidden">
          <h3 className="text-sm font-semibold capitalize">{fmtDayShort(selected)}</h3>
          <DayAgenda date={selected} scopeIds={scopeIds} showTasks={showTasks} />
        </div>
      )}
      <p className="hidden text-xs text-muted sm:block">Kliknij dzień, aby dodać spotkanie, wizytę lub zadanie. ⚑ – wizyta, ☐ – termin zadania.</p>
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
    <div className="flex flex-col gap-4">
      <Button size="sm" variant="ghost" className="self-start" onClick={() => setPast(!past)}>
        {past ? "Ukryj minione" : "Pokaż minione (60 dni)"}
      </Button>
      {groups.size === 0 && <p className="py-6 text-center text-sm text-muted">Brak wpisów.</p>}
      {[...groups.entries()].map(([date, list]) => (
        <div key={date} className="flex flex-col gap-2">
          <button onClick={() => openDay(date)} className={clsx("self-start text-sm font-semibold capitalize", date === t ? "text-accent" : date < t ? "text-muted" : "")}>
            {date === t ? "Dzisiaj · " : ""}
            {fmtDayShort(date)}
          </button>
          {list.map((i) => (
            <AgendaItem key={i.key} item={i} onOpen={() => openItem(i)} />
          ))}
        </div>
      ))}
    </div>
  );
}
