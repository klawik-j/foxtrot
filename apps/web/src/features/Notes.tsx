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
        <Button size="sm" variant={compact ? "secondary" : "primary"} icon={<Plus size={20} aria-hidden />} onClick={() => forms.open({ kind: "note", defaults: { scopeId } })}>
          Notatka
        </Button>
      </div>
      {notes.length === 0 && (
        <EmptyState icon={<StickyNote />}>Brak notatek. Zapisz ustalenia z telefonu albo spotkania.</EmptyState>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {notes.map((n) => (
          <Card key={n.id} onClick={() => forms.open({ kind: "note", note: n })} className="p-4">
            <div className="flex items-baseline gap-2">
              <span className="min-w-0 flex-1 text-base font-bold">{n.title || "Notatka"}</span>
              <span className="text-sm tabular-nums text-muted">{fmtDate(n.date)}</span>
            </div>
            {n.body && <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-base text-muted">{n.body}</p>}
          </Card>
        ))}
      </div>
    </div>
  );
}
