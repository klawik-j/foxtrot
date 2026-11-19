import { ArrowLeft, CheckCircle2, FileDown, ListPlus, Loader2, Plus, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { visitStatusLabel } from "@el/shared";
import { Button, DictateButton, EditButton, Section, Textarea } from "../components/ui";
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

  return (
    <div className="flex max-w-3xl flex-col gap-7">
      <div className="flex flex-col gap-2.5">
        <Link to={`/s/${scope.id}/wizyty`} className="inline-flex items-center gap-1 self-start text-sm text-muted hover:text-fg">
          <ArrowLeft size={16} /> <span style={{ color: scope.color }}>{scope.name}</span> / Wizyty
        </Link>
        <div>
          <h1 className="flex items-start gap-0.5 text-xl font-bold leading-tight sm:text-3xl">
            <span>{visit.title}</span>
            <EditButton label="Edytuj wizytę" onClick={() => forms.open({ kind: "visit", visit })} />
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted">
            <span className="capitalize">{fmtDayShort(visit.date)}</span>
            {visit.time && <span>{visit.time}</span>}
            <span className={visit.status === "done" ? "text-green-300" : visit.status === "planned" ? "text-sky-300" : undefined}>· {visitStatusLabel[visit.status]}</span>
          </div>
          {visit.attendees && <div className="mt-0.5 text-sm text-muted">Obecni: {visit.attendees}</div>}
        </div>
        <div className="flex flex-wrap gap-2">
          {isPlanned && (
            <Button size="sm" icon={<CheckCircle2 size={16} />} onClick={() => m.update("visits", visit.id, { status: "done", date: visit.date > today() ? today() : visit.date })}>
              Odbyta
            </Button>
          )}
          <Link to={`/s/${scope.id}/wizyty/${visit.id}/raport`} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface-2 px-3 text-sm font-medium hover:bg-surface-3">
            <FileDown size={16} /> Raport PDF
          </Link>
        </div>
      </div>

      {(isPlanned || prep.tasks.length > 0) && (
        <Section title={`Przygotowanie do wizyty (${prep.tasks.length + prep.defects.length})`}>
          {prep.tasks.length === 0 && prep.defects.length === 0 && <p className="text-sm text-muted">Nic do przygotowania.</p>}
          {prep.tasks.map((t) => (
            <TaskRow key={t.id} task={t} showScope={false} />
          ))}
          <Button size="sm" variant="ghost" className="self-start" icon={<ListPlus size={16} />} onClick={() => forms.open({ kind: "task", defaults: { scopeId: scope.id, visitId: visit.id } })}>
            Dodaj punkt do tej wizyty
          </Button>
        </Section>
      )}

      <Section
        title="Notatka i ustalenia"
        actions={
          <span className="text-xs text-muted">
            {notes.state === "saving" && (
              <span className="inline-flex items-center gap-1">
                <Loader2 size={12} className="animate-spin" /> Zapisywanie…
              </span>
            )}
            {notes.state === "pending" && "Niezapisane zmiany…"}
            {notes.state === "saved" && "✓ Zapisano"}
          </span>
        }
      >
        <Textarea
          value={notes.value}
          onChange={(e) => notes.setValue(e.target.value)}
          className="min-h-36"
          placeholder="Co sprawdzono, co ustalono… Na iPhonie możesz dyktować mikrofonem na klawiaturze."
        />
        <div className="flex justify-end">
          <DictateButton onText={(t) => notes.setValue((prev) => appendText(prev, t))} />
        </div>
      </Section>

      <Section title={`Zdjęcia (${photos.length})`} actions={<UploadButton meta={{ scopeId: scope.id, visitId: visit.id, role: "photo" }} />}>
        <PhotoGrid files={photos} emptyText="Brak zdjęć." />
      </Section>

      <Section
        title={`Nowe usterki (${own.length})`}
        actions={
          <Button size="sm" variant="primary" icon={<Plus size={16} />} onClick={() => forms.open({ kind: "defect", defaults: { scopeId: scope.id, visitId: visit.id }, contextVisitId: visit.id })}>
            Usterka
          </Button>
        }
      >
        {own.length === 0 && <p className="text-sm text-muted">Brak nowych usterek.</p>}
        {own.map((x) => (
          <DefectRow key={x.id} defect={x} contextVisitId={visit.id} />
        ))}
      </Section>

      {carried.length > 0 && (
        <Section title={<span className="inline-flex items-center gap-2"><Wrench size={14} /> Otwarte usterki z poprzednich wizyt ({carried.length})</span>}>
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
  );
}
