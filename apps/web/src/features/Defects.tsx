import clsx from "clsx";
import { Camera, CheckCircle2, ListPlus, MapPin, MessageSquarePlus, Pencil, User } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { defectStatusLabel, type Defect, type InputOf } from "@el/shared";
import { Badge, Button, DictateButton, DueBadge, Field, Input, ListRow, Modal, ScopeTag, Select, Textarea } from "../components/ui";
import { FormBody, FormFooter, Row, nn, useFormState } from "../components/formParts";
import { PhotoGrid, UploadButton } from "../components/Files";
import { uid } from "../lib/api";
import { useData, useMutate } from "../lib/data";
import { fmtDate, fmtDateTime } from "../lib/dates";
import { defectLocation, defectLocationOptions, listsOf, scopeById } from "../lib/model";
import { useForms } from "./forms";

export const defectTone = { to_fix: "danger", to_check: "warn", closed: "ok" } as const;
const statusColor = { to_fix: "#f87171", to_check: "#fb923c", closed: "#4ade80" } as const;

export function DefectStatusBadge({ status }: { status: Defect["status"] }) {
  return <Badge tone={defectTone[status]}>{defectStatusLabel[status]}</Badge>;
}

export function DefectRow({ defect, contextVisitId, showScope, hideStatus }: { defect: Defect; contextVisitId?: string; showScope?: boolean; hideStatus?: boolean }) {
  const d = useData();
  const forms = useForms();
  const photos = d.files.filter((f) => f.defectId === defect.id && f.mime.startsWith("image/"));
  const scope = scopeById(d, defect.scopeId);
  const loc = defectLocation(defect);
  const closed = defect.status === "closed";
  return (
    <ListRow
      muted={closed}
      stripe={showScope ? scope?.color : undefined}
      onClick={() => forms.open({ kind: "defectView", defectId: defect.id, contextVisitId })}
      leading={<span className="h-3 w-3 shrink-0 rounded-full" style={{ background: statusColor[defect.status] }} title={defectStatusLabel[defect.status]} />}
      title={<span className={clsx(closed && "line-through")}>{defect.title}</span>}
      meta={
        <>
          {!closed && defect.dueDate && <DueBadge date={defect.dueDate} />}
          {showScope ? (
            <ScopeTag scope={scope} />
          ) : hideStatus ? null : (
            <span className="font-medium" style={{ color: statusColor[defect.status] }}>
              {defectStatusLabel[defect.status]}
            </span>
          )}
          {loc && !showScope && (
            <span className="inline-flex min-w-0 max-w-full items-center gap-1">
              <MapPin size={12} className="shrink-0" /> <span className="truncate">{loc}</span>
            </span>
          )}
        </>
      }
      trailing={
        photos.length > 0 ? (
          <span className="relative shrink-0">
            <img src={`/api/files/${photos[photos.length - 1].id}/thumb`} alt="" className="h-11 w-11 rounded-lg object-cover" />
            {photos.length > 1 && <span className="absolute -bottom-1 -right-1 rounded-full bg-surface-3 px-1.5 text-[10px] font-semibold">{photos.length}</span>}
          </span>
        ) : undefined
      }
    />
  );
}

export function DefectForm({ defect, defaults, contextVisitId, onClose }: { defect?: Defect; defaults?: Partial<InputOf<"defects">>; contextVisitId?: string; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const scopeId = defect?.scopeId ?? defaults?.scopeId ?? "";
  const opts = defectLocationOptions(d, scopeId);
  const people = [...new Set([...d.contacts.filter((c) => c.scopeId === scopeId).map((c) => [c.name, c.company].filter(Boolean).join(" – ")), ...d.defects.map((x) => x.responsible).filter(Boolean)])] as string[];
  const [v, set, , append] = useFormState({
    title: defect?.title ?? defaults?.title ?? "",
    description: defect?.description ?? "",
    status: defect?.status ?? defaults?.status ?? "to_fix",
    dueDate: defect?.dueDate ?? "",
    responsible: defect?.responsible ?? "",
    building: defect?.building ?? "",
    floor: defect?.floor ?? "",
    unit: defect?.unit ?? "",
    spot: defect?.spot ?? "",
  });
  const [photos, setPhotos] = useState<File[]>([]);
  const valid = !!v.title.trim();

  const save = async () => {
    if (!valid) return;
    const data = {
      ...v,
      title: v.title.trim(),
      description: nn(v.description),
      dueDate: nn(v.dueDate),
      responsible: nn(v.responsible),
      building: nn(v.building),
      floor: nn(v.floor),
      unit: nn(v.unit),
      spot: nn(v.spot),
    };
    onClose();
    if (defect) {
      m.update("defects", defect.id, { ...data, _visitId: contextVisitId ?? null });
      return;
    }
    const id = uid();
    const created = await m.create("defects", { ...data, id, scopeId, visitId: defaults?.visitId ?? contextVisitId ?? null });
    if (created) for (const p of photos) await m.upload(p, { scopeId, defectId: id, visitId: defaults?.visitId ?? contextVisitId ?? null, role: "before" });
  };

  const loc = (k: "building" | "floor" | "unit" | "spot", label: string, ph: string) => (
    <Field label={label}>
      <Input value={v[k]} onChange={(e) => set(k, e.target.value)} placeholder={ph} list={`loc-${k}`} />
      <datalist id={`loc-${k}`}>
        {opts[k].map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </Field>
  );

  return (
    <Modal open onClose={onClose} title={defect ? "Edytuj usterkę" : "Nowa usterka / poprawka"} footer={<FormFooter onCancel={onClose} onDelete={defect ? () => (m.remove("defects", defect.id), onClose()) : undefined} disabled={!valid} />}>
      <FormBody onSubmit={save}>
        <Field label="Co jest do poprawy?">
          <Input autoFocus value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="np. Brak oznaczeń w rozdzielnicy" />
        </Field>
        <Field label="Opis">
          <Textarea value={v.description} onChange={(e) => set("description", e.target.value)} />
          <div className="flex justify-end">
            <DictateButton onText={(t) => append("description", t)} />
          </div>
        </Field>
        <Row>
          <Field label="Status">
            <Select value={v.status} onChange={(e) => set("status", e.target.value as typeof v.status)}>
              <option value="to_fix">Do poprawy</option>
              <option value="to_check">Do sprawdzenia</option>
              <option value="closed">Zamknięta</option>
            </Select>
          </Field>
          <Field label="Termin poprawki">
            <Input type="date" value={v.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
          </Field>
        </Row>
        <Field label="Osoba odpowiedzialna">
          <Input value={v.responsible} onChange={(e) => set("responsible", e.target.value)} list="defect-people" placeholder="np. Wykonawca – kierownik robót" />
          <datalist id="defect-people">
            {people.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Field>
        <div className="rounded-2xl border border-line p-3">
          <p className="mb-3 text-xs font-medium uppercase tracking-wide text-muted">Lokalizacja (wypełnij potrzebne pola)</p>
          <div className="grid grid-cols-3 gap-3">
            {loc("building", "Budynek", "B")}
            {loc("floor", "Piętro", "2")}
            {loc("unit", "Lokal", "14 – kuchnia")}
          </div>
          <div className="mt-3">{loc("spot", "Dokładne miejsce", "Ściana przy wejściu, gniazdo po lewej")}</div>
        </div>
        {!defect && (
          <div className="flex flex-col gap-2">
            <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2 text-sm">
              <Camera size={16} /> Dodaj zdjęcia
              <input type="file" accept="image/*" multiple hidden onChange={(e) => setPhotos([...photos, ...Array.from(e.target.files ?? [])])} />
            </label>
            {photos.length > 0 && <p className="text-xs text-muted">Wybrano zdjęć: {photos.length} (zostaną wysłane po zapisaniu)</p>}
          </div>
        )}
      </FormBody>
    </Modal>
  );
}

export function DefectView({ defectId, contextVisitId, onClose }: { defectId: string; contextVisitId?: string; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const forms = useForms();
  const [note, setNote] = useState("");
  const defect = d.defects.find((x) => x.id === defectId);
  if (!defect) return null;
  const scope = scopeById(d, defect.scopeId);
  const origin = d.visits.find((v) => v.id === defect.visitId);
  const photos = d.files.filter((f) => f.defectId === defect.id);
  const history = d.defectEvents.filter((e) => e.defectId === defect.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const linkedTask = d.tasks.find((t) => t.defectId === defect.id);
  const loc = defectLocation(defect);

  const setStatus = (status: Defect["status"]) => {
    m.update("defects", defect.id, { status, _visitId: contextVisitId ?? null, _note: note || null });
    setNote("");
  };
  const addNote = () => {
    if (!note.trim()) return;
    m.update("defects", defect.id, { _visitId: contextVisitId ?? null, _note: note.trim() });
    setNote("");
  };
  const addTask = () => {
    const list = listsOf(d, defect.scopeId)[0];
    if (!list) return;
    m.create("tasks", { scopeId: defect.scopeId, listId: list.id, title: `Poprawka: ${defect.title}`, dueDate: defect.dueDate, defectId: defect.id, notes: loc || null, nextVisit: true });
  };

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          Usterka <DefectStatusBadge status={defect.status} />
        </span>
      }
      footer={
        <>
          <Button icon={<Pencil size={16} />} onClick={() => forms.open({ kind: "defect", defect, contextVisitId })} className="mr-auto">
            Edytuj
          </Button>
          {linkedTask ? (
            <Badge tone="info" className="self-center">
              <ListPlus size={13} /> W to do: {linkedTask.done ? "wykonane" : "otwarte"}
            </Badge>
          ) : (
            <Button icon={<ListPlus size={16} />} onClick={addTask}>
              Dodaj do to do
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Gotowe
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <div>
          <h3 className="text-xl font-semibold">{defect.title}</h3>
          {defect.description && <p className="mt-1 whitespace-pre-wrap text-sm text-fg/85">{defect.description}</p>}
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            <span style={{ color: scope?.color }}>{scope?.name}</span>
            {loc && (
              <span className="inline-flex items-center gap-1">
                <MapPin size={14} /> {loc}
              </span>
            )}
            {defect.responsible && (
              <span className="inline-flex items-center gap-1">
                <User size={14} /> {defect.responsible}
              </span>
            )}
            {defect.dueDate && defect.status !== "closed" && <DueBadge date={defect.dueDate} prefix="Poprawka: " />}
            {origin && (
              <Link to={`/s/${defect.scopeId}/wizyty/${origin.id}`} onClick={onClose} className="underline-offset-2 hover:underline">
                z wizyty {fmtDate(origin.date)}
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Zmień status{contextVisitId ? " (zapisze się w historii tej wizyty)" : ""}</span>
          <div className="grid grid-cols-3 gap-2">
            {(["to_fix", "to_check", "closed"] as const).map((s) => (
              <button
                key={s}
                onClick={() => s !== defect.status && setStatus(s)}
                className={clsx("flex h-12 items-center justify-center gap-1.5 rounded-xl border text-sm font-semibold transition", defect.status === s ? "border-transparent text-black" : "border-line bg-surface-2 text-muted hover:text-fg")}
                style={defect.status === s ? { background: statusColor[s] } : undefined}
              >
                {s === "closed" && <CheckCircle2 size={16} />}
                {defectStatusLabel[s]}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ustalenia / komentarz do historii" onKeyDown={(e) => e.key === "Enter" && addNote()} />
            <Button icon={<MessageSquarePlus size={16} />} disabled={!note.trim()} onClick={addNote}>
              Dodaj
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="flex-1 text-xs font-medium uppercase tracking-wide text-muted">Zdjęcia przed i po</span>
            <UploadButton meta={{ scopeId: defect.scopeId, defectId: defect.id, visitId: contextVisitId ?? defect.visitId, role: "before" }} label="Przed" />
            <UploadButton meta={{ scopeId: defect.scopeId, defectId: defect.id, visitId: contextVisitId ?? null, role: "after" }} label="Po poprawce" />
          </div>
          <PhotoGrid files={photos} emptyText="Brak zdjęć." />
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted">Historia</span>
          <ol className="relative ml-2 border-l border-line">
            {history.map((e) => {
              const v = d.visits.find((x) => x.id === e.visitId);
              return (
                <li key={e.id} className="mb-3 ml-4">
                  <span className="absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full" style={{ background: e.toStatus ? statusColor[e.toStatus] : "var(--color-muted)" }} />
                  <div className="text-sm">
                    {e.kind === "created" && <>Zgłoszona jako „{defectStatusLabel[e.toStatus ?? "to_fix"]}”</>}
                    {e.kind === "status" && (
                      <>
                        {defectStatusLabel[e.fromStatus ?? "to_fix"]} → <b>{defectStatusLabel[e.toStatus ?? "to_fix"]}</b>
                      </>
                    )}
                    {e.kind === "comment" && <>Komentarz</>}
                    {e.note && <span className="text-fg/80"> — {e.note}</span>}
                  </div>
                  <div className="text-xs text-muted">
                    {fmtDateTime(e.createdAt)}
                    {v && <> · wizyta {fmtDate(v.date)}</>}
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </Modal>
  );
}
