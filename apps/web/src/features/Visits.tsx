import clsx from "clsx";
import { Camera, CalendarPlus, HardHat, Plus, Wrench, Zap } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { visitStatusLabel, type Visit } from "@el/shared";
import { Badge, Button, Card, Chips, EmptyState, Input, Section, ShowMore } from "../components/ui";
import { uid } from "../lib/api";
import { useData, useMutate } from "../lib/data";
import { daysUntil, fmtDateLong, fmtDayShort, today } from "../lib/dates";
import { listsOf, nextVisitOf, openDefects, pastVisits, plannedVisits, visitPreparation } from "../lib/model";
import { DefectRow } from "./Defects";
import { NotesSection } from "./Notes";
import { TaskRow } from "./Tasks";
import { WaitingRow } from "./Waiting";
import { useForms } from "./forms";

export function VisitCard({ visit }: { visit: Visit }) {
  const d = useData();
  const nav = useNavigate();
  const photos = d.files.filter((f) => f.visitId === visit.id && f.mime.startsWith("image/")).length;
  const defects = d.defects.filter((x) => x.visitId === visit.id).length;
  const n = daysUntil(visit.date);
  return (
    <Card onClick={() => nav(`/s/${visit.scopeId}/wizyty/${visit.id}`)} className="flex items-center gap-3 rounded-xl p-2.5">
      <div className={clsx("flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl", visit.status === "planned" ? "bg-accent/15 text-accent" : "bg-surface-2 text-muted")}>
        <span className="text-lg font-bold leading-none">{Number(visit.date.slice(8, 10))}</span>
        <span className="text-[10px] uppercase">{fmtDayShort(visit.date).split(" ")[2]}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className={clsx("truncate font-medium", visit.status === "cancelled" && "text-muted line-through")}>{visit.title}</div>
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="capitalize">{fmtDayShort(visit.date)}</span>
          {visit.time && <span>{visit.time}</span>}
          {visit.status === "planned" ? (
            <Badge tone={n <= 2 ? "warn" : "info"}>{n === 0 ? "Dzisiaj" : n === 1 ? "Jutro" : n < 0 ? "Zaplanowana (minęła)" : `za ${n} dni`}</Badge>
          ) : (
            <Badge tone={visit.status === "done" ? "ok" : "none"}>{visitStatusLabel[visit.status]}</Badge>
          )}
          {photos > 0 && (
            <span className="inline-flex items-center gap-1">
              <Camera size={12} /> {photos}
            </span>
          )}
          {defects > 0 && (
            <span className="inline-flex items-center gap-1">
              <Wrench size={12} /> {defects}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}

export function useStartVisitNow() {
  const m = useMutate();
  const nav = useNavigate();
  return (scopeId: string) => {
    const id = uid();
    const now = new Date();
    m.create("visits", { id, scopeId, title: "Wizyta", date: today(), time: `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`, status: "done" });
    nav(`/s/${scopeId}/wizyty/${id}`);
  };
}

export function VisitsSection({ scopeId }: { scopeId: string }) {
  const d = useData();
  const forms = useForms();
  const startNow = useStartVisitNow();
  const [filter, setFilter] = useState<"open" | "to_fix" | "to_check">("open");
  const defects = openDefects(d, scopeId).filter((x) => filter === "open" || x.status === filter);
  const upcoming = plannedVisits(d, scopeId);
  const past = pastVisits(d, scopeId);

  const allOpen = openDefects(d, scopeId);
  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="primary" icon={<Zap size={16} />} onClick={() => startNow(scopeId)}>
          Wizyta teraz
        </Button>
        <Button size="sm" icon={<CalendarPlus size={16} />} onClick={() => forms.open({ kind: "visit", defaults: { scopeId } })}>
          Zaplanuj
        </Button>
        <Button size="sm" icon={<Wrench size={16} />} onClick={() => forms.open({ kind: "defect", defaults: { scopeId } })}>
          Usterka
        </Button>
      </div>

      <Section title={`Niezamknięte usterki (${allOpen.length})`}>
        {allOpen.length > 4 && (
          <Chips
            value={filter}
            onChange={setFilter}
            options={[
              { value: "open", label: "Wszystkie" },
              { value: "to_fix", label: "Do poprawy" },
              { value: "to_check", label: "Do sprawdzenia" },
            ]}
          />
        )}
        {defects.length === 0 ? <p className="text-sm text-muted">Brak otwartych usterek.</p> : <ShowMore items={defects.map((x) => <DefectRow key={x.id} defect={x} />)} />}
      </Section>

      {upcoming.length > 0 && (
        <Section title="Zaplanowane wizyty">
          {upcoming.map((v) => (
            <VisitCard key={v.id} visit={v} />
          ))}
        </Section>
      )}

      <Section title="Historia wizyt">
        {past.length === 0 ? (
          <EmptyState>
            <HardHat className="mx-auto mb-2" /> Brak wizyt. „Wizyta teraz” otwiera notatkę z dzisiejszą datą.
          </EmptyState>
        ) : (
          <ShowMore items={past.map((v) => <VisitCard key={v.id} visit={v} />)} />
        )}
      </Section>

      <Section title="Notatki ogólne">
        <NotesSection scopeId={scopeId} compact />
      </Section>
    </div>
  );
}

export function NextVisitSection({ scopeId }: { scopeId: string }) {
  const d = useData();
  const m = useMutate();
  const forms = useForms();
  const nav = useNavigate();
  const [point, setPoint] = useState("");
  const next = nextVisitOf(d, scopeId);
  const prep = next ? visitPreparation(d, next) : { tasks: d.tasks.filter((t) => t.scopeId === scopeId && !t.done && t.nextVisit && !t.visitId), defects: openDefects(d, scopeId) };
  const toCheck = prep.defects.filter((x) => x.status === "to_check");
  const toFix = prep.defects.filter((x) => x.status === "to_fix");
  const waiting = d.waiting.filter((w) => w.scopeId === scopeId && !w.done);

  const addPoint = () => {
    const list = listsOf(d, scopeId)[0];
    if (!point.trim() || !list) return;
    m.create("tasks", { scopeId, listId: list.id, title: point.trim(), nextVisit: true, visitId: null });
    setPoint("");
  };

  return (
    <div className="flex flex-col gap-6">
      {next ? (
        <Card className="flex flex-wrap items-center gap-3 border-accent/40 bg-accent/5 p-4" onClick={() => nav(`/s/${scopeId}/wizyty/${next.id}`)}>
          <HardHat className="text-accent" />
          <div className="min-w-0 flex-1">
            <div className="text-xs uppercase tracking-wide text-muted">Najbliższa wizyta</div>
            <div className="text-lg font-semibold capitalize">
              {fmtDateLong(next.date)} {next.time && `· ${next.time}`}
            </div>
            <div className="text-sm text-muted">{next.title}</div>
          </div>
          <Button size="sm">Otwórz</Button>
        </Card>
      ) : (
        <EmptyState action={<Button icon={<CalendarPlus size={16} />} onClick={() => forms.open({ kind: "visit", defaults: { scopeId } })}>Zaplanuj wizytę</Button>}>
          Brak zaplanowanej wizyty. Lista poniżej przejdzie na najbliższą wizytę, gdy ją zaplanujesz w kalendarzu.
        </EmptyState>
      )}

      <Section title={`Moje punkty i zadania (${prep.tasks.length})`}>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addPoint();
          }}
        >
          <Input value={point} onChange={(e) => setPoint(e.target.value)} placeholder="Dodaj punkt na następną wizytę…" />
          <Button type="submit" icon={<Plus size={18} />} disabled={!point.trim()} aria-label="Dodaj" />
        </form>
        {prep.tasks.map((t) => (
          <TaskRow key={t.id} task={t} showScope={false} inNextVisit />
        ))}
      </Section>

      <Section title={`Do ponownego sprawdzenia (${toCheck.length})`}>
        {toCheck.length === 0 ? <p className="text-sm text-muted">Nic do sprawdzenia.</p> : toCheck.map((x) => <DefectRow key={x.id} defect={x} contextVisitId={next?.id} hideStatus />)}
      </Section>

      <Section title={`Otwarte poprawki (${toFix.length})`}>
        {toFix.length === 0 ? <p className="text-sm text-muted">Brak otwartych poprawek.</p> : toFix.map((x) => <DefectRow key={x.id} defect={x} contextVisitId={next?.id} hideStatus />)}
      </Section>

      {waiting.length > 0 && (
        <Section title={`Czekam na… (${waiting.length})`}>
          {waiting.map((w) => (
            <WaitingRow key={w.id} item={w} />
          ))}
        </Section>
      )}
    </div>
  );
}
