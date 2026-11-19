import { ExternalLink } from "lucide-react";
import { useNavigate } from "react-router";
import type { CalEvent, InputOf, Visit } from "@el/shared";
import { Button, DictateButton, Field, Input, Modal, Select, Textarea, autoFocusDesktop, buttonClass } from "../components/ui";
import { FormBody, FormFooter, Row, ScopeSelect, nn, useFormState, useTried } from "../components/formParts";
import { uid } from "../lib/api";
import { useData, useMutate } from "../lib/data";
import { liveScopes, officeOf, scopeById } from "../lib/model";
import { today } from "../lib/dates";
import { googleCalendarUrl } from "../lib/gcal";

export function EventForm({ event, defaults, onClose }: { event?: CalEvent; defaults?: Partial<InputOf<"events">>; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const [v, set, , append] = useFormState({
    title: event?.title ?? defaults?.title ?? "",
    scopeId: event?.scopeId ?? defaults?.scopeId ?? officeOf(d).id,
    date: event?.date ?? defaults?.date ?? today(),
    startTime: event?.startTime ?? defaults?.startTime ?? "",
    endTime: event?.endTime ?? defaults?.endTime ?? "",
    location: event?.location ?? defaults?.location ?? "",
    notes: event?.notes ?? defaults?.notes ?? "",
  });
  const scope = scopeById(d, v.scopeId);
  const valid = v.title.trim() && v.date;
  const [tried, attempt] = useTried();
  const save = () => {
    if (!valid) return attempt();
    const data = { ...v, title: v.title.trim(), startTime: nn(v.startTime), endTime: nn(v.endTime), location: nn(v.location), notes: nn(v.notes) };
    if (event) m.update("events", event.id, data);
    else m.create("events", data);
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={event ? "Edytuj spotkanie" : "Nowe spotkanie"}
      footer={
        <FormFooter onCancel={onClose} onDelete={event ? () => (m.remove("events", event.id), onClose()) : undefined}>
          {v.title && v.date && (
            <a
              className={buttonClass({ variant: "ghost", className: "text-info" })}
              target="_blank"
              rel="noreferrer"
              href={googleCalendarUrl({ title: `[${scope?.name}] ${v.title}`, date: v.date, start: v.startTime, end: v.endTime, details: v.notes, location: v.location || scope?.address })}
            >
              <ExternalLink size={18} aria-hidden /> Google Calendar
            </a>
          )}
        </FormFooter>
      }
    >
      <FormBody onSubmit={save}>
        <Field label="Tytuł" error={tried && !v.title.trim() && "Wpisz tytuł spotkania"}>
          <Input autoFocus={autoFocusDesktop} value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="np. Rada budowy…" autoComplete="off" />
        </Field>
        <Field label="Biuro / budowa">
          <ScopeSelect value={v.scopeId} onChange={(id) => set("scopeId", id)} />
        </Field>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <Field label="Data" className="col-span-2 sm:col-span-1" error={tried && !v.date && "Wybierz datę"}>
            <Input type="date" value={v.date} onChange={(e) => set("date", e.target.value)} />
          </Field>
          <Field label="Od">
            <Input type="time" value={v.startTime} onChange={(e) => set("startTime", e.target.value)} />
          </Field>
          <Field label="Do">
            <Input type="time" value={v.endTime} onChange={(e) => set("endTime", e.target.value)} />
          </Field>
        </div>
        <Field label="Miejsce">
          <Input value={v.location} onChange={(e) => set("location", e.target.value)} placeholder={scope?.address ?? "np. biuro inwestora…"} autoComplete="off" />
        </Field>
        <Field label="Notatka">
          <Textarea value={v.notes} onChange={(e) => set("notes", e.target.value)} />
          <div className="flex justify-end">
            <DictateButton onText={(t) => append("notes", t)} />
          </div>
        </Field>
      </FormBody>
    </Modal>
  );
}

export function VisitForm({ visit, defaults, openAfterCreate, onClose }: { visit?: Visit; defaults?: Partial<InputOf<"visits">>; openAfterCreate?: boolean; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const nav = useNavigate();
  const sites = liveScopes(d).filter((s) => s.kind === "site");
  const [v, set] = useFormState({
    title: visit?.title ?? defaults?.title ?? "Wizyta",
    scopeId: visit?.scopeId ?? defaults?.scopeId ?? sites[0]?.id ?? "",
    date: visit?.date ?? defaults?.date ?? today(),
    time: visit?.time ?? defaults?.time ?? "",
    status: visit?.status ?? defaults?.status ?? "planned",
    attendees: visit?.attendees ?? defaults?.attendees ?? "",
  });
  const valid = !!(v.scopeId && v.date && scopeById(d, v.scopeId)?.kind === "site");
  const [tried, attempt] = useTried();
  const save = () => {
    if (!valid) return attempt();
    const data = { ...v, title: v.title.trim() || "Wizyta", time: nn(v.time), attendees: nn(v.attendees) };
    if (visit) {
      const { scopeId: _ignored, ...rest } = data;
      m.update("visits", visit.id, rest);
    }
    else {
      const id = uid();
      m.create("visits", { ...data, id });
      if (openAfterCreate) nav(`/s/${v.scopeId}/wizyty/${id}`);
    }
    onClose();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={visit ? "Edytuj wizytę" : "Nowa wizyta na budowie"}
      footer={<FormFooter onCancel={onClose} onDelete={visit ? () => (m.remove("visits", visit.id), onClose(), nav(`/s/${visit.scopeId}/wizyty`)) : undefined} />}
    >
      {sites.length === 0 && !visit ? (
        <p className="text-base text-muted">Najpierw dodaj budowę w zakładce Inspektor.</p>
      ) : (
        <FormBody onSubmit={save}>
          {!visit && (
            <Field label="Budowa" error={tried && scopeById(d, v.scopeId)?.kind !== "site" && "Wybierz budowę"}>
              <ScopeSelect sitesOnly value={v.scopeId} onChange={(id) => set("scopeId", id)} />
            </Field>
          )}
          <Field label="Tytuł wizyty">
            <Input value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="np. Odbiór tras kablowych…" autoComplete="off" />
          </Field>
          <Row>
            <Field label="Data" error={tried && !v.date && "Wybierz datę"}>
              <Input type="date" value={v.date} onChange={(e) => set("date", e.target.value)} />
            </Field>
            <Field label="Godzina">
              <Input type="time" value={v.time} onChange={(e) => set("time", e.target.value)} />
            </Field>
          </Row>
          <Field label="Status">
            <Select value={v.status} onChange={(e) => set("status", e.target.value as typeof v.status)}>
              <option value="planned">Zaplanowana</option>
              <option value="done">Odbyta</option>
              <option value="cancelled">Odwołana</option>
            </Select>
          </Field>
          <Field label="Obecni (opcjonalnie)">
            <Input value={v.attendees} onChange={(e) => set("attendees", e.target.value)} placeholder="np. kierownik robót, wykonawca…" autoComplete="off" />
          </Field>
          {visit && (
            <Button size="sm" variant="ghost" className="self-start" onClick={() => window.open(googleCalendarUrl({ title: `[${scopeById(d, v.scopeId)?.name}] Wizyta: ${v.title}`, date: v.date, start: v.time, location: scopeById(d, v.scopeId)?.address }), "_blank")}>
              <ExternalLink size={18} aria-hidden /> Dodaj do Google Calendar
            </Button>
          )}
        </FormBody>
      )}
    </Modal>
  );
}
