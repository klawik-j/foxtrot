import { CalendarPlus, HardHat, ListPlus } from "lucide-react";
import { useNavigate } from "react-router";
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
  const nav = useNavigate();
  const items = useCalendarItems({ scopeIds, showTasks }).filter((i) => i.date === date);
  const single = scopeIds?.length === 1 ? scopeIds[0] : undefined;
  const singleScope = scopeById(d, single);
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <Button size="sm" icon={<CalendarPlus size={15} />} onClick={() => forms.open({ kind: "event", defaults: { date, scopeId: single } })}>
          Spotkanie
        </Button>
        <Button size="sm" icon={<HardHat size={15} />} disabled={singleScope?.kind === "office"} onClick={() => forms.open({ kind: "visit", defaults: { date, scopeId: singleScope?.kind === "site" ? single : undefined } })}>
          Wizyta
        </Button>
        <Button size="sm" icon={<ListPlus size={15} />} onClick={() => forms.open({ kind: "task", defaults: { dueDate: date, scopeId: single } })}>
          Zadanie
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="py-3 text-center text-sm text-muted">Nic nie zaplanowano.</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {items.map((i) => (
            <AgendaItem
              key={i.key}
              item={i}
              onOpen={() => {
                if (i.kind === "visit") {
                  onLeave?.();
                  nav(`/s/${i.scope.id}/wizyty/${i.id}`);
                } else if (i.kind === "event") forms.open({ kind: "event", event: d.events.find((e) => e.id === i.id) });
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
    <Modal open onClose={onClose} title={<span className="capitalize">{fmtDateLong(date)}</span>}>
      <DayAgenda date={date} scopeIds={scopeIds} onLeave={onClose} />
    </Modal>
  );
}
