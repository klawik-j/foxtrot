import clsx from "clsx";
import { Camera, CheckCircle2, ListPlus, MapPin, MessageSquarePlus, Pencil, User } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { defectStatusLabel, type Defect, type InputOf } from "@el/shared";
import { Badge, Button, DictateButton, DueBadge, Field, Input, ListRow, Modal, ScopeTag, Select, Textarea, autoFocusDesktop, buttonClass } from "../components/ui";
import { FormBody, FormFooter, Row, nn, useFormState, useTried } from "../components/formParts";
import { PhotoGrid, UploadButton } from "../components/Files";
import { uid } from "../lib/api";
import { useData, useMutate } from "../lib/data";
import { fmtDate, fmtDateTime } from "../lib/dates";
import { defectLocation, defectLocationOptions, listsOf, scopeById } from "../lib/model";
import { useForms } from "./forms";

export const defectTone = { to_fix: "danger", to_check: "warn", closed: "ok" } as const;
const statusColor = { to_fix: "var(--color-status-fix)", to_check: "var(--color-status-check)", closed: "var(--color-status-closed)" } as const;
const statusText = { to_fix: "text-danger", to_check: "text-warn", closed: "text-ok" } as const;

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
      leading={<span className="size-3.5 shrink-0 rounded-full ring-2 ring-surface" style={{ background: statusColor[defect.status] }} role="img" aria-label={defectStatusLabel[defect.status]} title={defectStatusLabel[defect.status]} />}
      title={<span className={clsx(closed && "line-through")}>{defect.title}</span>}
      meta={
        <>
          {!closed && defect.dueDate && <DueBadge date={defect.dueDate} />}
          {showScope ? (
            <ScopeTag scope={scope} />
          ) : hideStatus ? null : (
            <span className={clsx("font-semibold", statusText[defect.status])}>{defectStatusLabel[defect.status]}</span>
          )}
          {loc && !showScope && (
            <span className="inline-flex min-w-0 max-w-full items-center gap-1">
              <MapPin size={14} className="shrink-0" aria-hidden /> <span className="truncate">{loc}</span>
            </span>
          )}
        </>
      }
      trailing={
        photos.length > 0 ? (
          <span className="relative shrink-0">
            <img src={`/api/files/${photos[photos.length - 1].id}/thumb`} alt="" width={48} height={48} loading="lazy" className="size-12 rounded-control object-cover" />
            {photos.length > 1 && <span className="absolute -bottom-1 -right-1 rounded-full border border-line bg-surface px-1.5 text-xs font-bold tabular-nums" aria-label={`${photos.length} zdjęć`}>{photos.length}</span>}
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
  const [tried, attempt] = useTried();

  const save = async () => {
    if (!valid) return attempt();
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
      <Input value={v[k]} onChange={(e) => set(k, e.target.value)} placeholder={ph} list={`loc-${k}`} autoComplete="off" />
      <datalist id={`loc-${k}`}>
        {opts[k].map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </Field>
  );

  return (
    <Modal open onClose={onClose} title={defect ? "Edytuj usterkę" : "Nowa usterka / poprawka"} footer={<FormFooter onCancel={onClose} onDelete={defect ? () => (m.remove("defects", defect.id), onClose()) : undefined} />}>
      <FormBody onSubmit={save}>
        <Field label="Co jest do poprawy?" error={tried && !valid && "Opisz krótko usterkę"}>
          <Input autoFocus={autoFocusDesktop} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="np. Brak oznaczeń w rozdzielnicy…" autoComplete="off" />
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
          <Input value={v.responsible} onChange={(e) => set("responsible", e.target.value)} list="defect-people" placeholder="np. Wykonawca – kierownik robót…" autoComplete="off" />
          <datalist id="defect-people">
            {people.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
        </Field>
        <fieldset className="rounded-card border border-line p-4">
          <legend className="px-1 text-sm font-semibold">Lokalizacja</legend>
          <p className="mb-3 text-sm text-muted">Wypełnij tylko potrzebne pola.</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {loc("building", "Budynek", "B")}
            {loc("floor", "Piętro", "2")}
            <div className="col-span-2 sm:col-span-1">{loc("unit", "Lokal", "14 – kuchnia")}</div>
          </div>
          <div className="mt-3">{loc("spot", "Dokładne miejsce", "Ściana przy wejściu, gniazdo po lewej…")}</div>
        </fieldset>
        {!defect && (
          <div className="flex flex-col gap-2">
            <label className={buttonClass({ className: "w-fit cursor-pointer has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-ring" })}>
              <Camera size={20} aria-hidden /> Dodaj zdjęcia
              <input type="file" accept="image/*" multiple className="sr-only" onChange={(e) => setPhotos([...photos, ...Array.from(e.target.files ?? [])])} />
            </label>
            {photos.length > 0 && <p className="text-sm text-muted" role="status">Wybrano zdjęć: {photos.length} (zostaną wysłane po zapisaniu)</p>}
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
          <Button icon={<Pencil size={18} aria-hidden />} onClick={() => forms.open({ kind: "defect", defect, contextVisitId })} className="mr-auto">
            Edytuj
          </Button>
          {linkedTask ? (
            <Badge tone="info" className="self-center">
              <ListPlus size={14} aria-hidden /> W to do: {linkedTask.done ? "wykonane" : "otwarte"}
            </Badge>
          ) : (
            <Button icon={<ListPlus size={18} aria-hidden />} onClick={addTask}>
              Dodaj do to do
            </Button>
          )}
          <Button variant="primary" onClick={onClose}>
            Gotowe
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <div>
          <h3 className="text-2xl font-bold leading-tight">{defect.title}</h3>
          {defect.description && <p className="mt-2 whitespace-pre-wrap text-base">{defect.description}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-muted">
            <ScopeTag scope={scope} variant="chip" />
            {loc && (
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={16} aria-hidden /> {loc}
              </span>
            )}
            {defect.responsible && (
              <span className="inline-flex items-center gap-1.5">
                <User size={16} aria-hidden /> {defect.responsible}
              </span>
            )}
            {defect.dueDate && defect.status !== "closed" && <DueBadge date={defect.dueDate} prefix="Poprawka: " />}
            {origin && (
              <Link to={`/s/${defect.scopeId}/wizyty/${origin.id}`} onClick={onClose} className="font-medium text-fg underline underline-offset-2">
                z wizyty {fmtDate(origin.date)}
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <h4 className="text-base font-bold">
            Zmień status{contextVisitId ? <span className="font-normal text-muted"> – zapisze się w historii tej wizyty</span> : ""}
          </h4>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Status">
            {(["to_fix", "to_check", "closed"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={defect.status === s}
                onClick={() => s !== defect.status && setStatus(s)}
                className={clsx(
                  "flex min-h-tap-lg items-center justify-center gap-1.5 rounded-control border px-1 text-center text-sm font-bold leading-tight transition-[background-color,border-color,color] duration-150",
                  defect.status === s ? "border-transparent text-on-status" : "border-line bg-surface-2 text-fg hover:border-line-strong",
                )}
                style={defect.status === s ? { background: statusColor[s] } : undefined}
              >
                {s === "closed" && <CheckCircle2 size={18} className="shrink-0" aria-hidden />}
                {defectStatusLabel[s]}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ustalenia / komentarz do historii…" aria-label="Komentarz do historii" autoComplete="off" enterKeyHint="send" onKeyDown={(e) => e.key === "Enter" && addNote()} />
            <Button icon={<MessageSquarePlus size={18} aria-hidden />} disabled={!note.trim()} onClick={addNote}>
              Dodaj
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="flex-1 basis-full text-base font-bold sm:basis-auto">Zdjęcia przed i po</h4>
            <UploadButton meta={{ scopeId: defect.scopeId, defectId: defect.id, visitId: contextVisitId ?? defect.visitId, role: "before" }} label="Przed" />
            <UploadButton meta={{ scopeId: defect.scopeId, defectId: defect.id, visitId: contextVisitId ?? null, role: "after" }} label="Po poprawce" />
          </div>
          <PhotoGrid files={photos} emptyText="Brak zdjęć." />
        </div>

        <div className="flex flex-col gap-2.5">
          <h4 className="text-base font-bold">Historia</h4>
          <ol className="relative ml-2 border-l-2 border-line">
            {history.map((e) => {
              const v = d.visits.find((x) => x.id === e.visitId);
              return (
                <li key={e.id} className="mb-3 ml-4">
                  <span className="absolute -left-[7px] mt-1.5 size-3 rounded-full ring-2 ring-surface" style={{ background: e.toStatus ? statusColor[e.toStatus] : "var(--color-muted)" }} aria-hidden />
                  <div className="text-base">
                    {e.kind === "created" && <>Zgłoszona jako „{defectStatusLabel[e.toStatus ?? "to_fix"]}”</>}
                    {e.kind === "status" && (
                      <>
                        {defectStatusLabel[e.fromStatus ?? "to_fix"]} → <b>{defectStatusLabel[e.toStatus ?? "to_fix"]}</b>
                      </>
                    )}
                    {e.kind === "comment" && <>Komentarz</>}
                    {e.note && <span className="text-muted"> — {e.note}</span>}
                  </div>
                  <div className="text-sm text-muted">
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
