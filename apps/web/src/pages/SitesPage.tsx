import { AlertTriangle, CalendarClock, HardHat, MapPin, Plus } from "lucide-react";
import { Link, useSearchParams } from "react-router";
import type { Scope } from "@el/shared";
import { Badge, Button, Chips, EmptyState, PageTitle } from "../components/ui";
import { useData } from "../lib/data";
import { fmtDayShort, plural } from "../lib/dates";
import { siteSummary, sortScopes } from "../lib/model";
import { useForms } from "../features/forms";

type Filter = "active" | "planned" | "archive" | "trash";

export function SitesPage() {
  const d = useData();
  const forms = useForms();
  const [params, setParams] = useSearchParams();
  const raw = params.get("f");
  const filter: Filter = raw === "planned" || raw === "archive" || raw === "trash" ? raw : "active";
  const setFilter = (f: Filter) => setParams(f === "active" ? {} : { f }, { replace: true });
  const sites = d.scopes.filter((s) => s.kind === "site");
  const groups: Record<Filter, Scope[]> = {
    active: sites.filter((s) => !s.deletedAt && s.status === "active"),
    planned: sites.filter((s) => !s.deletedAt && s.status === "planned"),
    archive: sites.filter((s) => !s.deletedAt && s.status === "completed"),
    trash: sites.filter((s) => s.deletedAt),
  };
  const list = sortScopes(groups[filter]);

  return (
    <div className="flex flex-col gap-5">
      <PageTitle
        title="Inspektor"
        subtitle="Budowy, na których prowadzisz nadzór"
        actions={
          <Button size="sm" variant="primary" icon={<Plus size={20} aria-hidden />} onClick={() => forms.open({ kind: "scope" })}>
            Nowa budowa
          </Button>
        }
      />
      <Chips
        label="Filtr budów"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "active", label: `W trakcie (${groups.active.length})` },
          { value: "planned", label: `Przyszłe (${groups.planned.length})` },
          { value: "archive", label: `Archiwum (${groups.archive.length})` },
          ...(groups.trash.length ? [{ value: "trash" as const, label: `Kosz (${groups.trash.length})` }] : []),
        ]}
      />
      {list.length === 0 && (
        <EmptyState icon={<HardHat />} action={filter === "active" ? <Button variant="primary" icon={<Plus size={20} aria-hidden />} onClick={() => forms.open({ kind: "scope" })}>Dodaj budowę</Button> : undefined}>
          {filter === "trash" ? "Kosz jest pusty." : filter === "archive" ? "Brak zakończonych budów." : "Brak budów w tej grupie."}
        </EmptyState>
      )}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((s) => (
          <SiteTile key={s.id} scope={s} />
        ))}
      </div>
    </div>
  );
}

function SiteTile({ scope }: { scope: Scope }) {
  const d = useData();
  const sum = siteSummary(d, scope.id);
  const alerts = [
    sum.overdueDefects + sum.overdueTasks > 0 && `${sum.overdueDefects + sum.overdueTasks} po terminie`,
    sum.invoicesOverdue > 0 && "zaległa faktura",
  ].filter(Boolean);
  return (
    <Link
      to={`/s/${scope.id}`}
      className="relative flex flex-col gap-2 overflow-hidden rounded-card border border-line bg-surface p-4 pl-5 shadow-raise transition-[background-color,border-color] duration-150 hover:border-line-strong hover:bg-surface-2"
    >
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: scope.color }} aria-hidden />
      <h2 className="line-clamp-2 text-xl font-bold leading-tight">{scope.name}</h2>
      {scope.address && (
        <div className="flex min-w-0 items-center gap-1.5 text-base text-muted">
          <MapPin size={16} className="shrink-0" aria-hidden /> <span className="truncate">{scope.address}</span>
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted">
        {sum.next ? (
          <Badge tone="info">
            <CalendarClock size={14} aria-hidden /> wizyta {fmtDayShort(sum.next.date)}
          </Badge>
        ) : (
          <span>brak zaplanowanej wizyty</span>
        )}
        {sum.openDefects > 0 && (
          <span className="inline-flex items-center gap-1">
            <AlertTriangle size={14} aria-hidden /> {plural(sum.openDefects, "usterka", "usterki", "usterek")}
          </span>
        )}
        {alerts.map((a) => (
          <span key={a as string} className="font-semibold text-danger">
            {a}
          </span>
        ))}
      </div>
    </Link>
  );
}
