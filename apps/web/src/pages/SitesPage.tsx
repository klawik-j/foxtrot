import { AlertTriangle, CalendarClock, MapPin, Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { Scope } from "@el/shared";
import { Button, Chips, EmptyState, PageTitle } from "../components/ui";
import { useData } from "../lib/data";
import { fmtDayShort, plural } from "../lib/dates";
import { siteSummary, sortScopes } from "../lib/model";
import { useForms } from "../features/forms";

type Filter = "active" | "planned" | "archive" | "trash";

export function SitesPage() {
  const d = useData();
  const forms = useForms();
  const [filter, setFilter] = useState<Filter>("active");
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
        title="INSPEKTOR"
        actions={
          <Button size="sm" variant="primary" icon={<Plus size={16} />} onClick={() => forms.open({ kind: "scope" })}>
            Budowa
          </Button>
        }
      />
      <Chips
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
        <EmptyState action={filter === "active" ? <Button onClick={() => forms.open({ kind: "scope" })}>Dodaj budowę</Button> : undefined}>
          {filter === "trash" ? "Kosz jest pusty." : filter === "archive" ? "Brak zakończonych budów." : "Brak budów w tej grupie."}
        </EmptyState>
      )}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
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
    <Link to={`/s/${scope.id}`} className="relative flex flex-col gap-1.5 overflow-hidden rounded-2xl border border-line bg-surface p-4 pl-5 transition hover:border-surface-3 hover:bg-surface-2/60">
      <span className="absolute inset-y-0 left-0 w-1.5" style={{ background: scope.color }} />
      <h2 className="truncate text-lg font-bold leading-tight">{scope.name}</h2>
      {scope.address && (
        <div className="flex items-center gap-1 truncate text-sm text-muted">
          <MapPin size={13} className="shrink-0" /> <span className="truncate">{scope.address}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
        {sum.next ? (
          <span className="inline-flex items-center gap-1 font-medium text-accent">
            <CalendarClock size={13} /> wizyta {fmtDayShort(sum.next.date)}
          </span>
        ) : (
          <span>brak zaplanowanej wizyty</span>
        )}
        {sum.openDefects > 0 && (
          <span className="inline-flex items-center gap-1">
            <AlertTriangle size={13} /> {plural(sum.openDefects, "usterka", "usterki", "usterek")}
          </span>
        )}
        {alerts.length > 0 && <span className="font-medium text-red-300">{alerts.join(" · ")}</span>}
      </div>
    </Link>
  );
}
