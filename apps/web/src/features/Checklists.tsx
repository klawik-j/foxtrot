import { ClipboardCheck, Copy, Pencil, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { Checklist, ChecklistTemplate } from "@el/shared";
import clsx from "clsx";
import { Button, Card, EmptyState, Field, IconButton, Input, Modal, Select, Textarea, autoFocusDesktop } from "../components/ui";
import { useTried } from "../components/formParts";
import { uid } from "../lib/api";
import { useData, useMutate } from "../lib/data";
import { fmtDate, today } from "../lib/dates";

export function ChecklistsSection({ scopeId, visitId }: { scopeId: string; visitId?: string }) {
  const d = useData();
  const m = useMutate();
  const [openId, setOpenId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [manage, setManage] = useState(false);
  const lists = d.checklists.filter((c) => c.scopeId === scopeId && (!visitId || c.visitId === visitId)).sort((a, b) => (b.date ?? b.createdAt).localeCompare(a.date ?? a.createdAt));
  const open = lists.find((c) => c.id === openId);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-end gap-2">
        {!visitId && (
          <Button size="sm" variant="ghost" className="mr-auto" onClick={() => setManage(true)}>
            Szablony ({d.checklistTemplates.length})
          </Button>
        )}
        <Button size="sm" variant={visitId ? "secondary" : "primary"} icon={<Plus size={20} aria-hidden />} onClick={() => setStarting(true)}>
          Checklista
        </Button>
      </div>
      {lists.length === 0 && (
        <EmptyState icon={<ClipboardCheck />}>
          {visitId ? "Brak checklist dla tej wizyty." : "Utwórz checklistę z szablonu – każda kopia ma własne odhaczenia."}
        </EmptyState>
      )}
      <div className={visitId ? "grid gap-3" : "grid gap-3 sm:grid-cols-2"}>
        {lists.map((c) => {
          const done = c.items.filter((i) => i.checked).length;
          const pct = c.items.length ? Math.round((done / c.items.length) * 100) : 0;
          const visit = d.visits.find((v) => v.id === c.visitId);
          return (
            <Card key={c.id} onClick={() => setOpenId(c.id)} className="flex flex-col gap-2.5 p-4">
              <div className="flex items-baseline gap-2">
                <span className="flex-1 text-base font-semibold">{c.name}</span>
                <span className="text-sm font-semibold tabular-nums text-muted">
                  {done}/{c.items.length}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${c.name}: ${pct}%`}>
                <div className="h-full rounded-full bg-status-closed transition-[width] duration-300" style={{ width: `${pct}%` }} />
              </div>
              <div className="text-sm text-muted">
                {fmtDate(c.date)}
                {visit && !visitId ? ` · wizyta: ${visit.title}` : ""}
              </div>
            </Card>
          );
        })}
      </div>
      {starting && (
        <StartChecklist
          onClose={() => setStarting(false)}
          onStart={(tpl, name) => {
            const id = uid();
            m.create("checklists", {
              id,
              scopeId,
              visitId: visitId ?? null,
              templateId: tpl?.id ?? null,
              name,
              date: today(),
              items: (tpl?.items ?? []).map((text) => ({ id: uid(), text, checked: false })),
            });
            setStarting(false);
            setOpenId(id);
          }}
        />
      )}
      {open && <ChecklistModal checklist={open} onClose={() => setOpenId(null)} />}
      {manage && <TemplatesModal onClose={() => setManage(false)} />}
    </div>
  );
}

function StartChecklist({ onClose, onStart }: { onClose: () => void; onStart: (tpl: ChecklistTemplate | undefined, name: string) => void }) {
  const d = useData();
  const [tplId, setTplId] = useState(d.checklistTemplates[0]?.id ?? "");
  const tpl = d.checklistTemplates.find((t) => t.id === tplId);
  const [name, setName] = useState("");
  const finalName = name.trim() || tpl?.name || "Checklista";
  return (
    <Modal
      open
      onClose={onClose}
      title="Nowa checklista"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Anuluj
          </Button>
          <Button variant="primary" onClick={() => onStart(tpl, finalName)}>
            Utwórz
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Szablon">
          <Select value={tplId} onChange={(e) => setTplId(e.target.value)}>
            <option value="">— pusta checklista —</option>
            {d.checklistTemplates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.items.length})
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Nazwa (opcjonalnie)">
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={tpl?.name ?? "Checklista"} autoComplete="off" />
        </Field>
        {tpl && (
          <ul className="list-inside list-disc text-base text-muted">
            {tpl.items.map((i, idx) => (
              <li key={idx}>{i}</li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

function ChecklistModal({ checklist, onClose }: { checklist: Checklist; onClose: () => void }) {
  const m = useMutate();
  const d = useData();
  const [text, setText] = useState("");
  const [editName, setEditName] = useState(false);
  const [name, setName] = useState(checklist.name);
  const setItems = (items: Checklist["items"]) => m.update("checklists", checklist.id, { items });
  const add = () => {
    if (!text.trim()) return;
    setItems([...checklist.items, { id: uid(), text: text.trim(), checked: false }]);
    setText("");
  };
  const saveAsTemplate = () => {
    m.create("checklistTemplates", { name: checklist.name, items: checklist.items.map((i) => i.text) });
  };
  const hasTemplate = d.checklistTemplates.some((t) => t.name === checklist.name);
  return (
    <Modal
      open
      onClose={onClose}
      title={
        editName ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) m.update("checklists", checklist.id, { name: name.trim() });
              setEditName(false);
            }}
          >
            <Input autoFocus value={name} onChange={(e) => setName(e.target.value)} aria-label="Nazwa checklisty" autoComplete="off" />
            <Button type="submit" size="md">
              OK
            </Button>
          </form>
        ) : (
          <span className="flex items-center gap-1">
            {checklist.name}
            <IconButton label="Zmień nazwę" onClick={() => setEditName(true)}>
              <Pencil size={18} aria-hidden />
            </IconButton>
          </span>
        )
      }
      footer={
        <>
          <Button
            variant="danger"
            icon={<Trash2 size={18} aria-hidden />}
            className="mr-auto"
            onClick={() => {
              if (confirm("Usunąć checklistę?")) {
                m.remove("checklists", checklist.id);
                onClose();
              }
            }}
          >
            Usuń
          </Button>
          {!hasTemplate && (
            <Button icon={<Copy size={18} aria-hidden />} onClick={saveAsTemplate}>
              Zapisz jako szablon
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Gotowe
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        {checklist.items.map((item) => (
          <div key={item.id} className="flex items-center gap-1 rounded-control border border-line bg-surface-2 pr-1">
            {/* the whole text is the toggle: one big hit target */}
            <button
              type="button"
              role="checkbox"
              aria-checked={item.checked}
              onClick={() => setItems(checklist.items.map((i) => (i.id === item.id ? { ...i, checked: !i.checked } : i)))}
              className="flex min-h-tap-lg min-w-0 flex-1 items-center gap-3 rounded-control py-2 pl-3 text-left"
            >
              <span
                className={clsx("flex size-[1.625rem] shrink-0 items-center justify-center rounded-full border-2", item.checked ? "border-transparent bg-status-closed text-on-status" : "border-line-strong")}
                aria-hidden
              >
                {item.checked && (
                  <svg viewBox="0 0 16 16" className="size-4" fill="none" stroke="currentColor" strokeWidth={2.5}>
                    <path d="M3.5 8.5l3 3 6-7" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </span>
              <span className={clsx("text-base", item.checked && "text-muted line-through")}>{item.text}</span>
            </button>
            <IconButton label={`Usuń punkt: ${item.text}`} onClick={() => setItems(checklist.items.filter((i) => i.id !== item.id))}>
              <X size={18} aria-hidden />
            </IconButton>
          </div>
        ))}
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder="Dodaj punkt…" aria-label="Nowy punkt" enterKeyHint="done" autoComplete="off" />
          <Button type="submit" icon={<Plus size={20} aria-hidden />} disabled={!text.trim()} aria-label="Dodaj punkt" className="w-tap-lg px-0" />
        </form>
      </div>
    </Modal>
  );
}

export function TemplatesModal({ onClose }: { onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const [edit, setEdit] = useState<ChecklistTemplate | "new" | null>(null);
  return (
    <>
      <Modal open onClose={onClose} title="Szablony checklist" footer={<Button onClick={() => setEdit("new")} variant="primary" icon={<Plus size={20} aria-hidden />}>Nowy szablon</Button>}>
        <TemplatesList onEdit={setEdit} />
      </Modal>
      {edit && (
        <TemplateForm
          template={edit === "new" ? undefined : edit}
          onClose={() => setEdit(null)}
          onSave={(name, items) => {
            if (edit === "new") m.create("checklistTemplates", { name, items });
            else m.update("checklistTemplates", edit.id, { name, items });
            setEdit(null);
          }}
          onDelete={edit !== "new" ? () => (m.remove("checklistTemplates", edit.id), setEdit(null)) : undefined}
        />
      )}
      {d.checklistTemplates.length === 0 && null}
    </>
  );
}

export function TemplatesList({ onEdit }: { onEdit: (t: ChecklistTemplate) => void }) {
  const d = useData();
  if (!d.checklistTemplates.length) return <EmptyState>Brak szablonów. Utwórz listę rzeczy do sprawdzenia, której użyjesz wielokrotnie.</EmptyState>;
  return (
    <div className="flex flex-col gap-2">
      {d.checklistTemplates.map((t) => (
        <Card key={t.id} onClick={() => onEdit(t)} className="flex min-h-tap-lg items-center gap-3 px-4 py-3">
          <ClipboardCheck size={20} className="shrink-0 text-muted" aria-hidden />
          <span className="min-w-0 flex-1 text-base font-semibold">{t.name}</span>
          <span className="text-sm tabular-nums text-muted">{t.items.length}&nbsp;pkt.</span>
          <Pencil size={16} className="text-muted" aria-hidden />
        </Card>
      ))}
    </div>
  );
}

export function TemplateForm({ template, onClose, onSave, onDelete }: { template?: ChecklistTemplate; onClose: () => void; onSave: (name: string, items: string[]) => void; onDelete?: () => void }) {
  const [name, setName] = useState(template?.name ?? "");
  const [items, setItems] = useState((template?.items ?? []).join("\n"));
  const list = items.split("\n").map((s) => s.trim()).filter(Boolean);
  const [tried, attempt] = useTried();
  return (
    <Modal
      open
      onClose={onClose}
      title={template ? "Edytuj szablon" : "Nowy szablon"}
      footer={
        <>
          {onDelete && (
            <Button variant="danger" className="mr-auto" icon={<Trash2 size={18} aria-hidden />} onClick={() => confirm("Usunąć szablon?") && onDelete()}>
              Usuń
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Anuluj
          </Button>
          <Button variant="primary" onClick={() => (name.trim() ? onSave(name.trim(), list) : attempt())}>
            Zapisz
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Field label="Nazwa" error={tried && !name.trim() && "Wpisz nazwę szablonu"}>
          <Input autoFocus={autoFocusDesktop} value={name} onChange={(e) => setName(e.target.value)} placeholder="np. Odbiór rozdzielnicy…" autoComplete="off" />
        </Field>
        <Field label="Punkty (każdy w nowej linii)" hint={`${list.length} pkt.`}>
          <Textarea value={items} onChange={(e) => setItems(e.target.value)} className="min-h-48" placeholder={"Oznaczenia obwodów\nTest RCD\n…"} />
        </Field>
      </div>
    </Modal>
  );
}
