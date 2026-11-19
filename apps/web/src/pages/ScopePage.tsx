import { Archive, CalendarDays, ClipboardCheck, Clock, FileText, HardHat, Info, ListChecks, ListTodo, Navigation, Receipt, StickyNote, Trash2, Users, Zap } from "lucide-react";
import clsx from "clsx";
import { Link, Navigate, useNavigate, useParams } from "react-router";
import type { Scope } from "@el/shared";
import { scopeStatusLabel } from "@el/shared";
import { Button, Chips, EditButton } from "../components/ui";
import { useData } from "../lib/data";
import { fmtDayShort, plural } from "../lib/dates";
import { invoiceOverdue, nextVisitOf, openDefects, siteSummary } from "../lib/model";
import { CalendarView } from "../features/CalendarView";
import { ChecklistsSection } from "../features/Checklists";
import { ContactsSection } from "../features/Contacts";
import { DocumentsSection } from "../features/Documents";
import { InvoicesSection } from "../features/Invoices";
import { NotesSection } from "../features/Notes";
import { SiteDataSection, mapsUrl } from "../features/SiteData";
import { ScopeTasks } from "../features/Tasks";
import { NextVisitSection, VisitsSection, useStartVisitNow } from "../features/Visits";
import { WaitingSection } from "../features/Waiting";
import { useForms } from "../features/forms";

type SectionDef = { id: string; label: string; icon: typeof ListTodo; badge?: (s: Scope) => string | number | undefined };

const officeSections: SectionDef[] = [
  { id: "zadania", label: "Listy to do", icon: ListTodo },
  { id: "kalendarz", label: "Kalendarz", icon: CalendarDays },
  { id: "notatki", label: "Notatki", icon: StickyNote },
  { id: "czekam", label: "Czekam na…", icon: Clock },
  { id: "checklisty", label: "Checklisty", icon: ClipboardCheck },
  { id: "kontakty", label: "Kontakty", icon: Users },
];

const siteSections: SectionDef[] = [
  { id: "zadania", label: "Listy to do", icon: ListTodo },
  { id: "kalendarz", label: "Kalendarz", icon: CalendarDays },
  { id: "wizyty", label: "Wizyty i notatki", icon: HardHat },
  { id: "nastepna", label: "Na następną wizytę", icon: ListChecks },
  { id: "czekam", label: "Czekam na…", icon: Clock },
  { id: "checklisty", label: "Checklisty", icon: ClipboardCheck },
  { id: "kontakty", label: "Kontakty", icon: Users },
  { id: "faktury", label: "Faktury", icon: Receipt },
  { id: "dokumenty", label: "Dokumenty", icon: FileText },
  { id: "dane", label: "Dane budowy", icon: Info },
];

export function ScopePage() {
  const { scopeId, section } = useParams();
  const d = useData();
  const forms = useForms();
  const nav = useNavigate();
  const startNow = useStartVisitNow();
  const scope = d.scopes.find((s) => s.id === scopeId);
  if (!scope) return <Navigate to="/" replace />;
  const isOffice = scope.kind === "office";
  const sections = isOffice ? officeSections : siteSections;
  const current = sections.find((s) => s.id === section);
  const base = `/s/${scope.id}`;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3.5">
        <div className="flex items-start gap-3">
          <span className="mt-1 h-6 w-1.5 shrink-0 rounded-full" style={{ background: scope.color }} />
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-0.5 text-xl font-bold leading-tight sm:text-3xl">
              <span className="line-clamp-2">{isOffice ? "BIURO" : scope.name}</span>
              <EditButton label={isOffice ? "Edytuj biuro" : "Edytuj nazwę i dane"} onClick={() => forms.open({ kind: "scope", scope })} />
            </h1>
            {!isOffice && (
              <div className="mt-0.5 flex min-w-0 items-center gap-2 text-sm text-muted">
                <span className={clsx("shrink-0 whitespace-nowrap", scope.deletedAt ? "text-red-300" : scope.status === "active" ? "text-green-300" : undefined)}>
                  {scope.deletedAt ? "Kosz" : scopeStatusLabel[scope.status]}
                </span>
                {scope.address && (
                  <a href={mapsUrl(scope.address)} target="_blank" rel="noreferrer" className="inline-flex min-w-0 items-center gap-1 hover:text-fg">
                    · <span className="truncate">{scope.address}</span> <Navigation size={13} className="shrink-0 text-accent" />
                  </a>
                )}
              </div>
            )}
          </div>
          {!isOffice && !current && !scope.deletedAt && scope.status !== "completed" && (
            <Button size="sm" variant="primary" icon={<Zap size={16} />} onClick={() => startNow(scope.id)}>
              <span className="hidden sm:inline">Wizyta teraz</span>
              <span className="sm:hidden">Wizyta</span>
            </Button>
          )}
        </div>
        {scope.deletedAt && (
          <div className="flex items-center gap-2 rounded-xl bg-red-500/10 px-3 py-2 text-sm text-red-300">
            <Trash2 size={16} /> Ta budowa jest w koszu.
            <Link className="underline" to={`${base}/dane`}>
              Przywróć
            </Link>
          </div>
        )}
        {!scope.deletedAt && scope.status === "completed" && (
          <div className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm text-muted">
            <Archive size={16} /> Budowa zakończona – w archiwum. Historia, zdjęcia i faktury są zachowane.
          </div>
        )}
        {current && (
          <Chips
            value={current?.id ?? ""}
            onChange={(id) => nav(id ? `${base}/${id}` : base)}
            options={[{ value: "", label: "Przegląd" }, ...sections.map((s) => ({ value: s.id, label: s.label }))]}
          />
        )}
      </div>

      {!current && <Overview scope={scope} sections={sections} />}
      <div className={current?.id === "kalendarz" ? undefined : "w-full max-w-3xl"}>
        {current?.id === "zadania" && <ScopeTasks scopeId={scope.id} />}
        {current?.id === "kalendarz" && <CalendarView scopeIds={[scope.id]} />}
        {current?.id === "notatki" && <NotesSection scopeId={scope.id} />}
        {current?.id === "czekam" && <WaitingSection scopeId={scope.id} />}
        {current?.id === "checklisty" && <ChecklistsSection scopeId={scope.id} />}
        {current?.id === "kontakty" && <ContactsSection scopeId={scope.id} />}
        {current?.id === "wizyty" && <VisitsSection scopeId={scope.id} />}
        {current?.id === "nastepna" && <NextVisitSection scopeId={scope.id} />}
        {current?.id === "faktury" && <InvoicesSection scopeId={scope.id} />}
        {current?.id === "dokumenty" && <DocumentsSection scopeId={scope.id} />}
        {current?.id === "dane" && <SiteDataSection scope={scope} />}
      </div>
    </div>
  );
}

function Overview({ scope, sections }: { scope: Scope; sections: SectionDef[] }) {
  const d = useData();
  const sum = siteSummary(d, scope.id);
  const next = nextVisitOf(d, scope.id);
  const info: Record<string, string | undefined> = {
    zadania: `${plural(sum.openTasks, "otwarte", "otwarte", "otwartych")}${sum.overdueTasks ? ` · ${sum.overdueTasks} po terminie` : ""}`,
    kalendarz: (() => {
      const n = d.events.filter((e) => e.scopeId === scope.id && e.date >= new Date().toISOString().slice(0, 10)).length + (next ? 1 : 0);
      return n ? plural(n, "nadchodzący wpis", "nadchodzące wpisy", "nadchodzących wpisów") : "brak wpisów";
    })(),
    notatki: plural(d.notes.filter((n) => n.scopeId === scope.id).length, "notatka", "notatki", "notatek"),
    czekam: sum.waiting ? plural(sum.waiting, "otwarta sprawa", "otwarte sprawy", "otwartych spraw") : "nic",
    checklisty: plural(d.checklists.filter((c) => c.scopeId === scope.id).length, "lista", "listy", "list"),
    kontakty: plural(d.contacts.filter((c) => c.scopeId === scope.id).length, "osoba", "osoby", "osób"),
    wizyty: plural(openDefects(d, scope.id).length, "otwarta usterka", "otwarte usterki", "otwartych usterek"),
    nastepna: next ? `${fmtDayShort(next.date)}${next.time ? ` ${next.time}` : ""}` : "brak terminu",
    faktury: (() => {
      const inv = d.invoices.filter((i) => i.scopeId === scope.id);
      const overdue = inv.filter(invoiceOverdue).length;
      return overdue
        ? `${plural(overdue, "zaległa", "zaległe", "zaległych")}!`
        : plural(inv.filter((i) => i.status !== "paid").length, "nieopłacona", "nieopłacone", "nieopłaconych");
    })(),
    dokumenty: plural(d.documents.filter((x) => x.scopeId === scope.id && x.isCurrent).length, "aktualny", "aktualne", "aktualnych"),
    dane: scope.address ? "adres, dojazd, inwestor" : "uzupełnij dane",
  };
  const alert: Record<string, boolean> = {
    zadania: sum.overdueTasks > 0,
    wizyty: sum.overdueDefects > 0,
    faktury: sum.invoicesOverdue > 0,
  };
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {sections.map((s) => (
        <Link
          key={s.id}
          to={`/s/${scope.id}/${s.id}`}
          className="relative flex items-center gap-3 overflow-hidden rounded-xl border border-line bg-surface p-3 transition hover:border-surface-3 hover:bg-surface-2/60"
        >
          <s.icon size={22} className="shrink-0" style={{ color: scope.color }} />
          <div className="min-w-0">
            <div className="text-sm font-bold leading-tight">{s.label}</div>
            <div className={alert[s.id] ? "truncate text-xs font-medium text-red-300" : "truncate text-xs text-muted"}>{info[s.id]}</div>
          </div>
        </Link>
      ))}
    </div>
  );
}
