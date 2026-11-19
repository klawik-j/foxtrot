import clsx from "clsx";
import { ExternalLink, FolderOpen, Pencil, Plus } from "lucide-react";
import { Badge, Button, Card, EmptyState, IconButton } from "../components/ui";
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
          <a href={scope.docsUrl} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl bg-surface-2 px-3 text-sm font-medium hover:bg-surface-3">
            <FolderOpen size={16} /> Folder budowy w chmurze
          </a>
        )}
        <Button size="sm" variant="primary" className="ml-auto" icon={<Plus size={16} />} onClick={() => forms.open({ kind: "document", defaults: { scopeId } })}>
          Dokument
        </Button>
      </div>
      <p className="text-sm text-muted">Linki do projektów, schematów i protokołów z numerem rewizji – żeby nie pracować na starym rysunku. Duże pliki zostają w folderach w chmurze.</p>
      {docs.length === 0 && <EmptyState>Brak dokumentów.</EmptyState>}
      {[...groups.entries()].map(([name, versions]) => {
        const sorted = [...versions].sort((a, b) => Number(b.isCurrent) - Number(a.isCurrent) || b.createdAt.localeCompare(a.createdAt));
        const current = sorted[0];
        return (
          <Card key={name} className="flex flex-col gap-2 p-3">
            <div className="flex items-center gap-2">
              <span className="flex-1 font-semibold">{name}</span>
              {current.category && <Badge>{current.category}</Badge>}
              <Button size="sm" variant="ghost" icon={<Plus size={14} />} onClick={() => forms.open({ kind: "document", defaults: { scopeId, name, category: current.category, url: current.url } })}>
                Nowa rewizja
              </Button>
            </div>
            {sorted.map((doc) => (
              <div key={doc.id} className={clsx("flex items-center gap-2 rounded-xl px-3 py-2", doc.isCurrent ? "bg-green-500/10" : "bg-surface-2 text-muted")}>
                <span className="font-mono text-sm font-bold">rev. {doc.revision || "—"}</span>
                {doc.isCurrent ? <Badge tone="ok">aktualna</Badge> : <Badge tone="none">nieaktualna</Badge>}
                <span className="flex-1 truncate text-xs text-muted">
                  {fmtDate(doc.createdAt.slice(0, 10))} {doc.notes ? `· ${doc.notes}` : ""}
                </span>
                {doc.url && (
                  <a href={doc.url} target="_blank" rel="noreferrer" className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-surface-3" aria-label="Otwórz">
                    <ExternalLink size={16} />
                  </a>
                )}
                <IconButton label="Edytuj" onClick={() => forms.open({ kind: "document", doc })}>
                  <Pencil size={15} />
                </IconButton>
              </div>
            ))}
          </Card>
        );
      })}
    </div>
  );
}
