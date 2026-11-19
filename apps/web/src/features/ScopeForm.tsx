import { useNavigate } from "react-router";
import type { Scope } from "@el/shared";
import { palette } from "@el/shared";
import { ColorPicker, Field, Input, Modal, Select, Textarea, autoFocusDesktop } from "../components/ui";
import { FormBody, FormFooter, Row, nn, useFormState, useTried } from "../components/formParts";
import { uid } from "../lib/api";
import { useData, useMutate } from "../lib/data";

export function ScopeForm({ scope, onClose }: { scope?: Scope; onClose: () => void }) {
  const d = useData();
  const m = useMutate();
  const nav = useNavigate();
  const isOffice = scope?.kind === "office";
  const used = new Set(d.scopes.map((s) => s.color));
  const [v, set] = useFormState({
    name: scope?.name ?? "",
    color: scope?.color ?? palette.find((c) => !used.has(c)) ?? palette[1],
    status: scope?.status ?? "active",
    address: scope?.address ?? "",
    accessNotes: scope?.accessNotes ?? "",
    investor: scope?.investor ?? "",
    contractor: scope?.contractor ?? "",
    clientDetails: scope?.clientDetails ?? "",
    docsUrl: scope?.docsUrl ?? "",
    description: scope?.description ?? "",
    startDate: scope?.startDate ?? "",
    endDate: scope?.endDate ?? "",
  });
  const valid = !!v.name.trim();
  const [tried, attempt] = useTried();
  const save = () => {
    if (!valid) return attempt();
    const data = isOffice
      ? { name: v.name.trim(), color: v.color }
      : {
          name: v.name.trim(),
          color: v.color,
          status: v.status,
          address: nn(v.address),
          accessNotes: nn(v.accessNotes),
          investor: nn(v.investor),
          contractor: nn(v.contractor),
          clientDetails: nn(v.clientDetails),
          docsUrl: nn(v.docsUrl),
          description: nn(v.description),
          startDate: nn(v.startDate),
          endDate: nn(v.endDate),
        };
    if (scope) m.update("scopes", scope.id, data);
    else {
      const id = uid();
      m.create("scopes", { ...data, id, kind: "site", sortOrder: d.scopes.length });
      nav(`/s/${id}`);
    }
    onClose();
  };

  return (
    <Modal open wide onClose={onClose} title={scope ? (isOffice ? "Edytuj biuro" : "Edytuj nazwę i dane budowy") : "Nowa budowa"} footer={<FormFooter onCancel={onClose} />}>
      <FormBody onSubmit={save}>
        <Field label={isOffice ? "Nazwa" : "Nazwa budowy"} error={tried && !valid && "Wpisz nazwę"}>
          <Input autoFocus={autoFocusDesktop} value={v.name} onChange={(e) => set("name", e.target.value)} placeholder="np. Osiedle Słoneczne…" autoComplete="off" />
        </Field>
        <Field label="Kolor (w kalendarzu, na listach i kafelkach)">
          <ColorPicker value={v.color} onChange={(c) => set("color", c)} />
        </Field>
        {!isOffice && (
          <>
            <Row>
              <Field label="Status">
                <Select value={v.status} onChange={(e) => set("status", e.target.value as typeof v.status)}>
                  <option value="planned">Przyszła</option>
                  <option value="active">W trakcie</option>
                  <option value="completed">Zakończona (archiwum)</option>
                </Select>
              </Field>
              <Field label="Adres budowy">
                <Input value={v.address} onChange={(e) => set("address", e.target.value)} placeholder="ulica, miasto…" autoComplete="off" />
              </Field>
            </Row>
            <Row>
              <Field label="Początek nadzoru">
                <Input type="date" value={v.startDate} onChange={(e) => set("startDate", e.target.value)} />
              </Field>
              <Field label="Planowany koniec">
                <Input type="date" value={v.endDate} onChange={(e) => set("endDate", e.target.value)} />
              </Field>
            </Row>
            <Field label="Jak dojechać / wejść" hint="Parking, wejście, z kim umówić dostęp.">
              <Textarea value={v.accessNotes} onChange={(e) => set("accessNotes", e.target.value)} />
            </Field>
            <Row>
              <Field label="Inwestor">
                <Input value={v.investor} onChange={(e) => set("investor", e.target.value)} autoComplete="off" />
              </Field>
              <Field label="Wykonawca">
                <Input value={v.contractor} onChange={(e) => set("contractor", e.target.value)} autoComplete="off" />
              </Field>
            </Row>
            <Field label="Dane do faktury (nabywca)" hint="Nazwa, adres, NIP – faktury tej budowy nie muszą ich powtarzać.">
              <Textarea value={v.clientDetails} onChange={(e) => set("clientDetails", e.target.value)} />
            </Field>
            <Field label="Folder z dokumentacją (link)" hint="iCloud Drive / Google Drive / OneDrive – duże pliki zostają tam.">
              <Input type="url" inputMode="url" spellCheck={false} autoCapitalize="none" autoComplete="off" value={v.docsUrl} onChange={(e) => set("docsUrl", e.target.value)} placeholder="https://…" />
            </Field>
            <Field label="Opis / zakres nadzoru">
              <Textarea value={v.description} onChange={(e) => set("description", e.target.value)} />
            </Field>
          </>
        )}
      </FormBody>
    </Modal>
  );
}
