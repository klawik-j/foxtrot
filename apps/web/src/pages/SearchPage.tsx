import { Search } from "lucide-react";
import { useNavigate, useSearchParams } from "react-router";
import type { Scope } from "@el/shared";
import { Card, Input, PageTitle, ScopeTag, Section } from "../components/ui";
import { useData } from "../lib/data";
import { fmtDate } from "../lib/dates";
import { scopeById } from "../lib/model";
import { useForms, type FormReq } from "../features/forms";

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");

type Hit = { key: string; type: string; title: string; snippet?: string; scope?: Scope; date?: string | null; open: () => void };

export function SearchPage() {
  const d = useData();
  const forms = useForms();
  const nav = useNavigate();
  const [params, setParams] = useSearchParams();
  const q = params.get("q") ?? "";
  const terms = norm(q).split(/\s+/).filter(Boolean);
  const match = (...fields: (string | null | undefined)[]) => {
    const hay = norm(fields.filter(Boolean).join(" "));
    return terms.length > 0 && terms.every((t) => hay.includes(t));
  };
  const snippet = (text?: string | null) => {
    if (!text) return undefined;
    const i = norm(text).indexOf(terms[0] ?? "");
    return i < 0 ? text.slice(0, 120) : (i > 40 ? "…" : "") + text.slice(Math.max(0, i - 40), i + 80);
  };
  const form = (r: FormReq) => () => forms.open(r);

  const hits: Hit[] = [];
  if (terms.length) {
    for (const t of d.tasks) if (match(t.title, t.notes)) hits.push({ key: t.id, type: "Zadania", title: t.title, snippet: snippet(t.notes), scope: scopeById(d, t.scopeId), date: t.dueDate, open: form({ kind: "task", task: t }) });
    for (const x of d.defects) if (match(x.title, x.description, x.responsible, x.building, x.floor, x.unit, x.spot)) hits.push({ key: x.id, type: "Usterki", title: x.title, snippet: snippet(x.description), scope: scopeById(d, x.scopeId), date: x.dueDate, open: form({ kind: "defectView", defectId: x.id }) });
    for (const v of d.visits) if (match(v.title, v.notes, v.attendees)) hits.push({ key: v.id, type: "Wizyty i notatki z wizyt", title: v.title, snippet: snippet(v.notes), scope: scopeById(d, v.scopeId), date: v.date, open: () => nav(`/s/${v.scopeId}/wizyty/${v.id}`) });
    for (const n of d.notes) if (match(n.title, n.body)) hits.push({ key: n.id, type: "Notatki", title: n.title || "Notatka", snippet: snippet(n.body), scope: scopeById(d, n.scopeId), date: n.date, open: form({ kind: "note", note: n }) });
    for (const e of d.events) if (match(e.title, e.notes, e.location)) hits.push({ key: e.id, type: "Spotkania", title: e.title, snippet: snippet(e.notes), scope: scopeById(d, e.scopeId), date: e.date, open: form({ kind: "event", event: e }) });
    for (const w of d.waiting) if (match(w.what, w.fromWhom, w.notes)) hits.push({ key: w.id, type: "Czekam na…", title: w.what, snippet: w.fromWhom ? `od: ${w.fromWhom}` : undefined, scope: scopeById(d, w.scopeId), date: w.dueDate, open: form({ kind: "waiting", item: w }) });
    for (const c of d.contacts) if (match(c.name, c.company, c.role, c.phone, c.email, c.notes)) hits.push({ key: c.id, type: "Kontakty", title: c.name, snippet: [c.role, c.company, c.phone].filter(Boolean).join(" · "), scope: scopeById(d, c.scopeId), open: form({ kind: "contact", contact: c }) });
    for (const doc of d.documents) if (match(doc.name, doc.category, doc.notes, doc.revision)) hits.push({ key: doc.id, type: "Dokumenty", title: `${doc.name} rev. ${doc.revision ?? "—"}`, snippet: doc.isCurrent ? "aktualna" : "nieaktualna", scope: scopeById(d, doc.scopeId), open: form({ kind: "document", doc }) });
    for (const i of d.invoices) if (match(i.number, i.description, i.notes)) hits.push({ key: i.id, type: "Faktury", title: i.number || i.description || "Faktura", snippet: i.description ?? undefined, scope: scopeById(d, i.scopeId), date: i.issueDate ?? i.plannedDate, open: form({ kind: "invoice", invoice: i }) });
    for (const c of d.checklists) if (match(c.name, ...c.items.map((i) => i.text))) hits.push({ key: c.id, type: "Checklisty", title: c.name, scope: scopeById(d, c.scopeId), date: c.date, open: () => nav(`/s/${c.scopeId}/checklisty`) });
    for (const s of d.scopes) if (match(s.name, s.address, s.investor, s.contractor, s.description, s.accessNotes)) hits.push({ key: s.id, type: "Budowy", title: s.name, snippet: s.address ?? undefined, scope: s, open: () => nav(`/s/${s.id}`) });
    for (const f of d.files) if (match(f.caption, f.name)) hits.push({ key: f.id, type: "Zdjęcia i pliki", title: f.caption || f.name, scope: scopeById(d, f.scopeId), open: () => (f.visitId ? nav(`/s/${f.scopeId}/wizyty/${f.visitId}`) : f.defectId ? forms.open({ kind: "defectView", defectId: f.defectId }) : window.open(`/api/files/${f.id}/original`)) });
  }
  const groups = new Map<string, Hit[]>();
  for (const h of hits) groups.set(h.type, [...(groups.get(h.type) ?? []), h]);

  return (
    <div className="flex flex-col gap-5">
      <PageTitle title="Szukaj" subtitle="Zadania, notatki, usterki, wizyty, kontakty – ze wszystkich budów, także z archiwum" />
      <div className="relative">
        <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <Input autoFocus value={q} onChange={(e) => setParams({ q: e.target.value }, { replace: true })} placeholder="np. rozdzielnica" className="pl-10" />
      </div>
      {terms.length > 0 && hits.length === 0 && <p className="text-muted">Nic nie znaleziono.</p>}
      {[...groups.entries()].map(([type, list]) => (
        <Section key={type} title={`${type} (${list.length})`}>
          {list.map((h) => (
            <Card key={h.key} onClick={h.open} className="flex items-start gap-3 p-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{h.title}</div>
                {h.snippet && <div className="line-clamp-2 text-sm text-muted">{h.snippet}</div>}
              </div>
              <div className="flex flex-col items-end gap-1">
                <ScopeTag scope={h.scope} />
                {h.scope?.status === "completed" && h.scope.kind === "site" && <span className="text-[10px] text-muted">archiwum</span>}
                {h.date && <span className="text-xs text-muted">{fmtDate(h.date)}</span>}
              </div>
            </Card>
          ))}
        </Section>
      ))}
    </div>
  );
}
