import { Mail, Pencil, Phone, Plus, Users } from "lucide-react";
import { Button, Card, EmptyState, IconButton, buttonClass } from "../components/ui";
import { useData } from "../lib/data";
import { useForms } from "./forms";

export function ContactsSection({ scopeId }: { scopeId: string }) {
  const d = useData();
  const forms = useForms();
  const contacts = d.contacts.filter((c) => c.scopeId === scopeId).sort((a, b) => a.name.localeCompare(b.name, "pl"));
  return (
    <div className="flex flex-col gap-3">
      <div className="flex justify-end">
        <Button size="sm" variant="primary" icon={<Plus size={20} aria-hidden />} onClick={() => forms.open({ kind: "contact", defaults: { scopeId } })}>
          Kontakt
        </Button>
      </div>
      {contacts.length === 0 && (
        <EmptyState icon={<Users />}>Dodaj kierownika, wykonawcę, inwestora…</EmptyState>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {contacts.map((c) => (
          <Card key={c.id} className="flex flex-col gap-2 p-4">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <h3 className="text-lg font-bold leading-tight">{c.name}</h3>
                <div className="mt-0.5 text-base text-muted">{[c.role, c.company].filter(Boolean).join(", ")}</div>
              </div>
              <IconButton className="-mr-2 -mt-2" label={`Edytuj kontakt: ${c.name}`} onClick={() => forms.open({ kind: "contact", contact: c })}>
                <Pencil size={18} aria-hidden />
              </IconButton>
            </div>
            <div className="flex flex-wrap gap-2">
              {c.phone && (
                <a href={`tel:${c.phone.replace(/\s/g, "")}`} className={buttonClass({ size: "sm", className: "tabular-nums" })}>
                  <Phone size={18} className="text-ok" aria-hidden /> {c.phone}
                </a>
              )}
              {c.email && (
                <a href={`mailto:${c.email}`} className={buttonClass({ size: "sm", className: "min-w-0 max-w-full shrink" })}>
                  <Mail size={18} className="shrink-0 text-info" aria-hidden /> <span className="truncate">{c.email}</span>
                </a>
              )}
            </div>
            {c.notes && <p className="text-base text-muted">{c.notes}</p>}
          </Card>
        ))}
      </div>
    </div>
  );
}
