import { Mail, Pencil, Phone, Plus, Users } from "lucide-react";
import { Button, Card, EmptyState, IconButton } from "../components/ui";
import { useData } from "../lib/data";
import { useForms } from "./forms";

export function ContactsSection({ scopeId }: { scopeId: string }) {
  const d = useData();
  const forms = useForms();
  const contacts = d.contacts.filter((c) => c.scopeId === scopeId).sort((a, b) => a.name.localeCompare(b.name, "pl"));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button size="sm" variant="primary" icon={<Plus size={16} />} onClick={() => forms.open({ kind: "contact", defaults: { scopeId } })}>
          Kontakt
        </Button>
      </div>
      {contacts.length === 0 && (
        <EmptyState>
          <Users className="mx-auto mb-2" /> Dodaj kierownika, wykonawcę, inwestora…
        </EmptyState>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {contacts.map((c) => (
          <Card key={c.id} className="flex flex-col gap-2 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{c.name}</div>
                <div className="text-sm text-muted">{[c.role, c.company].filter(Boolean).join(" · ")}</div>
              </div>
              <IconButton label="Edytuj kontakt" onClick={() => forms.open({ kind: "contact", contact: c })}>
                <Pencil size={16} />
              </IconButton>
            </div>
            <div className="flex flex-wrap gap-2">
              {c.phone && (
                <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-green-500/15 px-3 text-sm font-medium text-green-300">
                  <Phone size={16} /> {c.phone}
                </a>
              )}
              {c.email && (
                <a href={`mailto:${c.email}`} className="inline-flex h-10 min-w-0 items-center gap-2 rounded-xl bg-sky-500/15 px-3 text-sm font-medium text-sky-300">
                  <Mail size={16} /> <span className="truncate">{c.email}</span>
                </a>
              )}
            </div>
            {c.notes && <p className="text-sm text-muted">{c.notes}</p>}
          </Card>
        ))}
      </div>
    </div>
  );
}
