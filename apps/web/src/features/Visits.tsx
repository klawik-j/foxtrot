import clsx from "clsx";
import { Camera, CalendarPlus, HardHat, Plus, Wrench, Zap } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { visitStatusLabel, type Visit } from "@el/shared";
import { Badge, Button, Card, Chips, EmptyState, Input, Section, ShowMore, buttonClass } from "../components/ui";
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
  const photos = d.files.filter((f) => f.visitId === visit.id && f.mime.startsWith("image/")).length;
  const defects = d.defects.filter((x) => x.visitId === visit.id).length;
  const n = daysUntil(visit.date);
  return (
    <Card to={`/s/${visit.scopeId}/wizyty/${visit.id}`} className="flex min-h-16 items-center gap-3 p-3">
      <div className={clsx("flex size-12 shrink-0 flex-col items-center justify-center rounded-control", visit.status === "planned" ? "bg-accent text-on-accent" : "bg-surface-3 text-fg")} aria-hidden>
        <span className="text-xl font-bold leading-none tabular-nums">{Number(visit.date.slice(8, 10))}</span>
        <span className="text-xs font-semibold">{fmtDayShort(visit.date).split(" ")[2]}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className={clsx("truncate text-base font-semibold", visit.status === "cancelled" && "text-muted line-through")}>{visit.title}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-muted">
          <span className="first-letter:uppercase">{fmtDayShort(visit.date)}</span>
          {visit.time && <span>{visit.time}</span>}
          {visit.status === "planned" ? (
            <Badge tone={n <= 2 ? "warn" : "info"}>{n === 0 ? "Dzisiaj" : n === 1 ? "Jutro" : n < 0 ? "Zaplanowana (minęła)" : `za ${n} dni`}</Badge>
          ) : (
            <Badge tone={visit.status === "done" ? "ok" : "none"}>{visitStatusLabel[visit.status]}</Badge>
          )}
          {photos > 0 && (
            <span className="inline-flex items-center gap-1">
              <Camera size={14} aria-label="zdjęcia" /> {photos}
            </span>
          )}
          {defects > 0 && (
            <span className="inline-flex items-center gap-1">
              <Wrench size={14} aria-label="usterki" /> {defects}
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
        <Button variant="primary" className="flex-1 basis-full sm:flex-none sm:basis-auto" icon={<Zap size={20} aria-hidden />} onClick={() => startNow(scopeId)}>
          Wizyta teraz
        </Button>
        <Button className="flex-1 sm:flex-none" icon={<CalendarPlus size={20} aria-hidden />} onClick={() => forms.open({ kind: "visit", defaults: { scopeId } })}>
          Zaplanuj
        </Button>
        <Button className="flex-1 sm:flex-none" icon={<Wrench size={20} aria-hidden />} onClick={() => forms.open({ kind: "defect", defaults: { scopeId } })}>
          Usterka
        </Button>
      </div>

      <Section title={`Niezamknięte usterki (${allOpen.length})`}>
        {allOpen.length > 4 && (
          <Chips
            label="Filtr usterek"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "open", label: "Wszystkie" },
              { value: "to_fix", label: "Do poprawy" },
              { value: "to_check", label: "Do sprawdzenia" },
            ]}
          />
        )}
        {defects.length === 0 ? <p className="text-base text-muted">Brak otwartych usterek.</p> : <ShowMore items={defects.map((x) => <DefectRow key={x.id} defect={x} />)} />}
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
          <EmptyState icon={<HardHat />}>Brak wizyt. „Wizyta teraz” otwiera notatkę z dzisiejszą datą.</EmptyState>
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
        <Card to={`/s/${scopeId}/wizyty/${next.id}`} className="flex flex-wrap items-center gap-3 border-l-[6px] border-l-accent p-4">
          <HardHat className="shrink-0 text-fg" aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-muted">Najbliższa wizyta</div>
            <div className="text-xl font-bold first-letter:uppercase">
              {fmtDateLong(next.date)} {next.time && <span className="tabular-nums">· {next.time}</span>}
            </div>
            <div className="text-base text-muted">{next.title}</div>
          </div>
          <span className={buttonClass({ size: "sm" })} aria-hidden>
            Otwórz
          </span>
        </Card>
      ) : (
        <EmptyState action={<Button icon={<CalendarPlus size={20} aria-hidden />} onClick={() => forms.open({ kind: "visit", defaults: { scopeId } })}>Zaplanuj wizytę</Button>}>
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
          <Input value={point} onChange={(e) => setPoint(e.target.value)} placeholder="Dodaj punkt na następną wizytę…" aria-label="Nowy punkt na następną wizytę" enterKeyHint="done" autoComplete="off" />
          <Button type="submit" icon={<Plus size={20} aria-hidden />} disabled={!point.trim()} aria-label="Dodaj punkt" className="w-tap-lg px-0" />
        </form>
        {prep.tasks.map((t) => (
          <TaskRow key={t.id} task={t} showScope={false} inNextVisit />
        ))}
      </Section>

      <Section title={`Do ponownego sprawdzenia (${toCheck.length})`}>
        {toCheck.length === 0 ? <p className="text-base text-muted">Nic do sprawdzenia.</p> : toCheck.map((x) => <DefectRow key={x.id} defect={x} contextVisitId={next?.id} hideStatus />)}
      </Section>

      <Section title={`Otwarte poprawki (${toFix.length})`}>
        {toFix.length === 0 ? <p className="text-base text-muted">Brak otwartych poprawek.</p> : toFix.map((x) => <DefectRow key={x.id} defect={x} contextVisitId={next?.id} hideStatus />)}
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
