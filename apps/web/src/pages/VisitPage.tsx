import { ArrowLeft, Check, CheckCircle2, FileDown, ListPlus, Loader2, Plus, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { visitStatusLabel } from "@el/shared";
import { Badge, Button, DictateButton, EditButton, Section, Textarea, buttonClass } from "../components/ui";
import { PhotoGrid, UploadButton } from "../components/Files";
import { useData, useMutate } from "../lib/data";
import { fmtDayShort, today } from "../lib/dates";
import { carriedDefects, defectsOfVisit, scopeById, visitPreparation } from "../lib/model";
import { ChecklistsSection } from "../features/Checklists";
import { DefectRow } from "../features/Defects";
import { TaskRow } from "../features/Tasks";
import { useForms } from "../features/forms";
import { appendText } from "../components/formParts";

function useAutosaveNotes(visitId: string, initial: string) {
  const m = useMutate();
  const [value, setValue] = useState(initial);
  const [state, setState] = useState<"idle" | "pending" | "saving" | "saved">("idle");
  const saved = useRef(initial);
  const timer = useRef<number | undefined>(undefined);
  const latest = useRef(value);
  latest.current = value;

  const flush = async (v: string) => {
    if (v === saved.current) return;
    setState("saving");
    const res = await m.update("visits", visitId, { notes: v || null });
    if (res) {
      saved.current = v;
      setState("saved");
    } else setState("pending");
  };

  useEffect(() => {
    if (value === saved.current) return;
    setState("pending");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => flush(value), 800);
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (value !== saved.current) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [value]);

  useEffect(
    () => () => {
      // save on unmount (navigating away inside the app)
      if (latest.current !== saved.current) void flush(latest.current);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return { value, setValue, state };
}

export function VisitPage() {
  const { visitId } = useParams();
  const d = useData();
  const visit = d.visits.find((v) => v.id === visitId);
  if (!visit) return <Navigate to="/" replace />;
  return <VisitView key={visit.id} visitId={visit.id} />;
}

function VisitView({ visitId }: { visitId: string }) {
  const d = useData();
  const m = useMutate();
  const forms = useForms();
  const visit = d.visits.find((v) => v.id === visitId)!;
  const scope = scopeById(d, visit.scopeId)!;
  const notes = useAutosaveNotes(visit.id, visit.notes ?? "");
  const photos = d.files.filter((f) => f.visitId === visit.id && !f.defectId);
  const own = defectsOfVisit(d, visit.id);
  const carried = carriedDefects(d, visit);
  const prep = visitPreparation(d, visit);
  const visitTasks = d.tasks.filter((t) => t.visitId === visit.id && t.done);
  const isPlanned = visit.status === "planned";

  const prepSection = (isPlanned || prep.tasks.length > 0) && (
    <Section title={`Przygotowanie do wizyty (${prep.tasks.length + prep.defects.length})`}>
      {prep.tasks.length === 0 && prep.defects.length === 0 && <p className="text-base text-muted">Nic do przygotowania.</p>}
      {prep.tasks.map((t) => (
        <TaskRow key={t.id} task={t} showScope={false} />
      ))}
      <Button size="sm" variant="ghost" className="self-start" icon={<ListPlus size={18} aria-hidden />} onClick={() => forms.open({ kind: "task", defaults: { scopeId: scope.id, visitId: visit.id } })}>
        Dodaj punkt do tej wizyty
      </Button>
    </Section>
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <Link to={`/s/${scope.id}/wizyty`} className="-ml-1 inline-flex min-h-tap min-w-0 max-w-full items-center gap-1.5 self-start rounded-control px-1 text-base font-medium text-muted hover:text-fg">
          <ArrowLeft size={20} className="shrink-0" aria-hidden />
          <span className="size-2.5 shrink-0 rounded-full" style={{ background: scope.color }} aria-hidden />
          <span className="truncate">{scope.name}</span>
          <span aria-hidden>/</span> Wizyty
        </Link>
        <div>
          <div className="flex items-start gap-1">
            <h1 className="min-w-0 text-3xl font-extrabold leading-none tracking-tight sm:text-4xl">{visit.title}</h1>
            <EditButton className="-mt-1.5" label="Edytuj wizytę" onClick={() => forms.open({ kind: "visit", visit })} />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-base text-muted">
            <span className="first-letter:uppercase">{fmtDayShort(visit.date)}</span>
            {visit.time && <span className="tabular-nums">{visit.time}</span>}
            <Badge tone={visit.status === "done" ? "ok" : visit.status === "planned" ? "info" : "none"}>{visitStatusLabel[visit.status]}</Badge>
          </div>
          {visit.attendees && <div className="mt-1 text-base text-muted">Obecni: {visit.attendees}</div>}
        </div>
        <div className="flex flex-wrap gap-2">
          {isPlanned && (
            <Button size="sm" icon={<CheckCircle2 size={18} aria-hidden />} onClick={() => m.update("visits", visit.id, { status: "done", date: visit.date > today() ? today() : visit.date })}>
              Oznacz jako odbytą
            </Button>
          )}
          <Link to={`/s/${scope.id}/wizyty/${visit.id}/raport`} className={buttonClass({ size: "sm" })}>
            <FileDown size={18} aria-hidden /> Raport PDF
          </Link>
        </div>
      </div>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
        <div className="flex min-w-0 flex-col gap-8">
          {prepSection && <div className="lg:hidden">{prepSection}</div>}
          <Section
            title="Notatka i ustalenia"
            actions={
              <span className="text-sm text-muted" role="status" aria-live="polite">
                {notes.state === "saving" && (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 size={14} className="animate-spin" aria-hidden /> Zapisywanie…
                  </span>
                )}
                {notes.state === "pending" && "Niezapisane zmiany…"}
                {notes.state === "saved" && (
                  <span className="inline-flex items-center gap-1 text-ok">
                    <Check size={16} aria-hidden /> Zapisano
                  </span>
                )}
              </span>
            }
          >
            <label htmlFor="visit-notes" className="sr-only">
              Notatka i ustalenia
            </label>
            <Textarea
              id="visit-notes"
              value={notes.value}
              onChange={(e) => notes.setValue(e.target.value)}
              className="min-h-40"
              placeholder="Co sprawdzono, co ustalono… Na iPhonie możesz dyktować mikrofonem na klawiaturze."
            />
            <div className="flex justify-end">
              <DictateButton onText={(t) => notes.setValue((prev) => appendText(prev, t))} />
            </div>
          </Section>

          <Section title={`Zdjęcia (${photos.length})`} actions={<UploadButton meta={{ scopeId: scope.id, visitId: visit.id, role: "photo" }} />}>
            <PhotoGrid files={photos} emptyText="Brak zdjęć z tej wizyty." />
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          {prepSection && <div className="hidden lg:block">{prepSection}</div>}
          <Section
            title={`Nowe usterki (${own.length})`}
            actions={
              <Button size="sm" variant="primary" icon={<Plus size={20} aria-hidden />} onClick={() => forms.open({ kind: "defect", defaults: { scopeId: scope.id, visitId: visit.id }, contextVisitId: visit.id })}>
                Usterka
              </Button>
            }
          >
            {own.length === 0 && <p className="text-base text-muted">Brak nowych usterek.</p>}
            {own.map((x) => (
              <DefectRow key={x.id} defect={x} contextVisitId={visit.id} />
            ))}
          </Section>

          {carried.length > 0 && (
            <Section title={<span className="inline-flex items-center gap-2"><Wrench size={18} aria-hidden /> Otwarte usterki z poprzednich wizyt ({carried.length})</span>}>
              {carried.map((x) => (
                <DefectRow key={x.id} defect={x} contextVisitId={visit.id} />
              ))}
            </Section>
          )}

          <Section title="Checklisty">
            <ChecklistsSection scopeId={scope.id} visitId={visit.id} />
          </Section>

          {visitTasks.length > 0 && (
            <Section title="Wykonane punkty tej wizyty">
              {visitTasks.map((t) => (
                <TaskRow key={t.id} task={t} showScope={false} />
              ))}
            </Section>
          )}
        </div>
      </div>
    </div>
  );
}
