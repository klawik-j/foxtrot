import { CalendarPlus, HardHat, ListPlus } from "lucide-react";
import { Button, Modal } from "../components/ui";
import { useData } from "../lib/data";
import { fmtDateLong } from "../lib/dates";
import { scopeById } from "../lib/model";
import { useForms } from "./forms";
import { useCalendarItems, AgendaItem } from "./calendarItems";

/** Entries of one day + quick "add" buttons with the date prefilled. */
export function DayAgenda({ date, scopeIds, showTasks = true, onLeave }: { date: string; scopeIds?: string[]; showTasks?: boolean; onLeave?: () => void }) {
  const d = useData();
  const forms = useForms();
  const items = useCalendarItems({ scopeIds, showTasks }).filter((i) => i.date === date);
  const single = scopeIds?.length === 1 ? scopeIds[0] : undefined;
  const singleScope = scopeById(d, single);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <Button size="sm" className="px-2" icon={<CalendarPlus size={18} aria-hidden />} onClick={() => forms.open({ kind: "event", defaults: { date, scopeId: single } })}>
          Spotkanie
        </Button>
        <Button size="sm" className="px-2" icon={<HardHat size={18} aria-hidden />} disabled={singleScope?.kind === "office"} onClick={() => forms.open({ kind: "visit", defaults: { date, scopeId: singleScope?.kind === "site" ? single : undefined } })}>
          Wizyta
        </Button>
        <Button size="sm" className="px-2" icon={<ListPlus size={18} aria-hidden />} onClick={() => forms.open({ kind: "task", defaults: { dueDate: date, scopeId: single } })}>
          Zadanie
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="py-3 text-center text-base text-muted">Nic nie zaplanowano.</p>
      ) : (
        <div className="flex flex-col gap-2">
          {items.map((i) => (
            <AgendaItem
              key={i.key}
              item={i}
              to={i.kind === "visit" ? `/s/${i.scope.id}/wizyty/${i.id}` : undefined}
              onOpen={() => {
                if (i.kind === "visit") onLeave?.();
                else if (i.kind === "event") forms.open({ kind: "event", event: d.events.find((e) => e.id === i.id) });
                else forms.open({ kind: "task", task: d.tasks.find((t) => t.id === i.id) });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function DaySheet({ date, scopeIds, onClose }: { date: string; scopeIds?: string[]; onClose: () => void }) {
  return (
    <Modal open onClose={onClose} title={<span className="block first-letter:uppercase">{fmtDateLong(date)}</span>}>
      <DayAgenda date={date} scopeIds={scopeIds} onLeave={onClose} />
    </Modal>
  );
}
