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

  const sectionBody = (
    <>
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
    </>
  );
  const canVisit = !isOffice && !scope.deletedAt && scope.status !== "completed";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-1 h-9 w-1.5 shrink-0 rounded-full" style={{ background: scope.color }} aria-hidden />
          <div className="min-w-0 flex-1">
            <div className="flex items-start gap-1">
              <h1 className="line-clamp-3 min-w-0 text-3xl font-extrabold leading-none tracking-tight sm:text-4xl">{isOffice ? "Biuro" : scope.name}</h1>
              <EditButton className="-mt-1.5" label={isOffice ? "Edytuj biuro" : "Edytuj nazwę i dane"} onClick={() => forms.open({ kind: "scope", scope })} />
            </div>
            {!isOffice && (
              <div className="mt-2 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-base text-muted">
                <span className={clsx("shrink-0 whitespace-nowrap font-semibold", scope.deletedAt ? "text-danger" : scope.status === "active" ? "text-ok" : undefined)}>
                  {scope.deletedAt ? "Kosz" : scopeStatusLabel[scope.status]}
                </span>
                {scope.address && (
                  <a href={mapsUrl(scope.address)} target="_blank" rel="noreferrer" className="inline-flex min-h-tap min-w-0 items-center gap-1.5 hover:text-fg">
                    <Navigation size={16} className="shrink-0 text-accent-ink" aria-hidden /> <span className="truncate underline-offset-2 hover:underline">{scope.address}</span>
                  </a>
                )}
              </div>
            )}
          </div>
          {canVisit && !current && (
            <Button variant="primary" className="max-sm:hidden" icon={<Zap size={20} aria-hidden />} onClick={() => startNow(scope.id)}>
              Wizyta teraz
            </Button>
          )}
        </div>
        {canVisit && !current && (
          <Button variant="primary" className="w-full sm:hidden" icon={<Zap size={20} aria-hidden />} onClick={() => startNow(scope.id)}>
            Wizyta teraz
          </Button>
        )}
        {scope.deletedAt && (
          <div role="status" className="flex flex-wrap items-center gap-2 rounded-card border border-danger/40 bg-danger/10 px-4 py-3 text-base text-danger">
            <Trash2 size={18} aria-hidden /> Ta budowa jest w koszu.
            <Link className="font-semibold underline underline-offset-2" to={`${base}/dane`}>
              Przywróć
            </Link>
          </div>
        )}
        {!scope.deletedAt && scope.status === "completed" && (
          <div role="status" className="flex items-start gap-2 rounded-card border border-line bg-surface-2 px-4 py-3 text-base text-muted">
            <Archive size={18} className="mt-0.5 shrink-0" aria-hidden /> Budowa zakończona – w archiwum. Historia, zdjęcia i faktury są zachowane.
          </div>
        )}
        {current && (
          <div className="lg:hidden">
            <Chips
              label="Sekcje"
              value={current?.id ?? ""}
              onChange={(id) => nav(id ? `${base}/${id}` : base)}
              options={[{ value: "", label: "Przegląd" }, ...sections.map((s) => ({ value: s.id, label: s.label }))]}
            />
          </div>
        )}
      </div>

      {!current && <Overview scope={scope} sections={sections} />}
      {current && (
        <div className="lg:grid lg:grid-cols-[13.5rem_minmax(0,1fr)] lg:items-start lg:gap-8 xl:gap-10">
          <nav aria-label="Sekcje" className="sticky top-6 hidden flex-col gap-0.5 lg:flex">
            <Link to={base} className="flex min-h-tap items-center gap-2.5 rounded-control px-3 text-sm font-semibold text-muted hover:bg-surface-3 hover:text-fg">
              Przegląd
            </Link>
            {sections.map((s) => (
              <Link
                key={s.id}
                to={`${base}/${s.id}`}
                aria-current={current.id === s.id ? "page" : undefined}
                className={clsx("flex min-h-tap items-center gap-2.5 rounded-control px-3 text-sm font-semibold", current.id === s.id ? "bg-fg text-bg" : "text-fg hover:bg-surface-3")}
              >
                <s.icon size={18} aria-hidden />
                {s.label}
              </Link>
            ))}
          </nav>
          <div className={clsx("min-w-0", current.id !== "kalendarz" && "max-w-reading xl:max-w-4xl")}>
            <h2 className="sr-only">{current.label}</h2>
            {sectionBody}
          </div>
        </div>
      )}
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
    <div className="grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 sm:grid-cols-3 sm:gap-3 xl:grid-cols-4">
      {sections.map((s) => (
        <Link
          key={s.id}
          to={`/s/${scope.id}/${s.id}`}
          className="relative flex min-h-16 items-center gap-3 overflow-hidden rounded-card border border-line bg-surface p-3.5 shadow-raise transition-[background-color,border-color] duration-150 hover:border-line-strong hover:bg-surface-2 sm:items-start sm:p-4"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-control" style={{ background: `color-mix(in srgb, ${scope.color} 20%, transparent)` }} aria-hidden>
            <s.icon size={22} className="text-fg" />
          </span>
          <div className="min-w-0">
            <div className="text-base font-bold leading-tight">{s.label}</div>
            <div className={alert[s.id] ? "mt-0.5 text-sm font-semibold text-danger" : "mt-0.5 text-sm text-muted"}>{info[s.id]}</div>
          </div>
        </Link>
      ))}
    </div>
  );
}
