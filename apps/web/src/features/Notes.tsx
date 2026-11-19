import { Plus, StickyNote } from "lucide-react";
import { Button, Card, EmptyState } from "../components/ui";
import { useData } from "../lib/data";
import { fmtDate } from "../lib/dates";
import { useForms } from "./forms";

export function NotesSection({ scopeId, compact }: { scopeId: string; compact?: boolean }) {
  const d = useData();
  const forms = useForms();
  const notes = d.notes.filter((n) => n.scopeId === scopeId).sort((a, b) => (b.date ?? b.createdAt).localeCompare(a.date ?? a.createdAt));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-end">
        <Button size="sm" variant={compact ? "secondary" : "primary"} icon={<Plus size={16} />} onClick={() => forms.open({ kind: "note", defaults: { scopeId } })}>
          Notatka
        </Button>
      </div>
      {notes.length === 0 && (
        <EmptyState>
          <StickyNote className="mx-auto mb-2" /> Brak notatek.
        </EmptyState>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {notes.map((n) => (
          <Card key={n.id} onClick={() => forms.open({ kind: "note", note: n })} className="p-4">
            <div className="flex items-baseline gap-2">
              <span className="flex-1 font-semibold">{n.title || "Notatka"}</span>
              <span className="text-xs text-muted">{fmtDate(n.date)}</span>
            </div>
            {n.body && <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-sm text-fg/80">{n.body}</p>}
          </Card>
        ))}
      </div>
    </div>
  );
}
