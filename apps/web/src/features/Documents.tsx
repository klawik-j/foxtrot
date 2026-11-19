import clsx from "clsx";
import { ExternalLink, FolderOpen, Pencil, Plus } from "lucide-react";
import { Badge, Button, Card, EmptyState, IconButton, buttonClass, iconButtonClass } from "../components/ui";
import { useData } from "../lib/data";
import { fmtDate } from "../lib/dates";
import { scopeById } from "../lib/model";
import { useForms } from "./forms";

export function DocumentsSection({ scopeId }: { scopeId: string }) {
  const d = useData();
  const forms = useForms();
  const scope = scopeById(d, scopeId);
  const docs = d.documents.filter((x) => x.scopeId === scopeId);
  const groups = new Map<string, typeof docs>();
  for (const doc of docs) groups.set(doc.name, [...(groups.get(doc.name) ?? []), doc]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {scope?.docsUrl && (
          <a href={scope.docsUrl} target="_blank" rel="noreferrer" className={buttonClass({ size: "sm" })}>
            <FolderOpen size={18} aria-hidden /> Folder budowy w chmurze
          </a>
        )}
        <Button size="sm" variant="primary" className="ml-auto" icon={<Plus size={20} aria-hidden />} onClick={() => forms.open({ kind: "document", defaults: { scopeId } })}>
          Dokument
        </Button>
      </div>
      <p className="text-base text-muted">Linki do projektów, schematów i protokołów z numerem rewizji – żeby nie pracować na starym rysunku. Duże pliki zostają w folderach w chmurze.</p>
      {docs.length === 0 && <EmptyState icon={<FolderOpen />}>Brak dokumentów. Dodaj link do projektu lub schematu z numerem rewizji.</EmptyState>}
      {[...groups.entries()].map(([name, versions]) => {
        const sorted = [...versions].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.createdAt.localeCompare(a.createdAt));
        const current = sorted[0];
        return (
          <Card key={name} className="flex flex-col gap-2 p-3 sm:p-4">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="min-w-0 flex-1 basis-40 text-base font-bold">{name}</h3>
              {current.category && <Badge>{current.category}</Badge>}
              <Button size="sm" variant="ghost" icon={<Plus size={18} aria-hidden />} onClick={() => forms.open({ kind: "document", defaults: { scopeId, name, category: current.category, url: current.url } })}>
                Nowa rewizja
              </Button>
            </div>
            {sorted.map((doc) => (
              <div key={doc.id} className={clsx("flex min-h-tap-lg items-center gap-2 rounded-control border py-1 pl-3 pr-1", doc.isCurrent ? "border-ok/40 bg-ok/10" : "border-line bg-surface-2 text-muted")}>
                <span className="whitespace-nowrap text-base font-bold tabular-nums">rev.&nbsp;{doc.revision || "—"}</span>
                {doc.isCurrent ? <Badge tone="ok">aktualna</Badge> : <Badge tone="none">nieaktualna</Badge>}
                <span className="min-w-0 flex-1 truncate text-sm text-muted">
                  {fmtDate(doc.createdAt.slice(0, 10))} {doc.notes ? `· ${doc.notes}` : ""}
                </span>
                {doc.url && (
                  <a href={doc.url} target="_blank" rel="noreferrer" className={iconButtonClass("text-fg")} aria-label={`Otwórz ${name} rev. ${doc.revision ?? ""}`} title="Otwórz">
                    <ExternalLink size={18} aria-hidden />
                  </a>
                )}
                <IconButton label={`Edytuj rewizję ${doc.revision ?? ""}`} onClick={() => forms.open({ kind: "document", doc })}>
                  <Pencil size={18} aria-hidden />
                </IconButton>
              </div>
            ))}
          </Card>
        );
      })}
    </div>
  );
}
