import { Archive, ArchiveRestore, FolderOpen, MapPin, Navigation, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import type { Scope } from "@el/shared";
import { scopeStatusLabel } from "@el/shared";
import { Badge, Button, Card, buttonClass } from "../components/ui";
import { useMutate } from "../lib/data";
import { fmtDate } from "../lib/dates";
import { useForms } from "./forms";

export const mapsUrl = (address: string) => `https://maps.apple.com/?daddr=${encodeURIComponent(address)}`;
export const googleMapsUrl = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;

function Info({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-sm font-semibold text-muted">{label}</div>
      <div className="mt-0.5 whitespace-pre-wrap text-base">{value}</div>
    </div>
  );
}

export function SiteDataSection({ scope }: { scope: Scope }) {
  const m = useMutate();
  const forms = useForms();
  const nav = useNavigate();
  const now = new Date().toISOString();
  return (
    <div className="flex flex-col gap-4">
      <Card className="flex flex-col gap-5 p-4 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="size-4 rounded-full" style={{ background: scope.color }} aria-hidden />
          <h3 className="min-w-0 flex-1 basis-[calc(100%-2rem)] text-xl font-bold sm:basis-0">{scope.name}</h3>
          <Badge>{scope.deletedAt ? "Kosz" : scopeStatusLabel[scope.status]}</Badge>
          <Button size="sm" icon={<Pencil size={18} aria-hidden />} onClick={() => forms.open({ kind: "scope", scope })}>
            Edytuj
          </Button>
        </div>
        {scope.address && (
          <div className="flex flex-wrap items-center gap-2">
            <MapPin size={18} className="shrink-0 text-muted" aria-hidden />
            <span className="min-w-0 flex-1 basis-48 text-base font-medium">{scope.address}</span>
            <a href={mapsUrl(scope.address)} target="_blank" rel="noreferrer" className={buttonClass({ variant: "primary", size: "sm" })}>
              <Navigation size={18} aria-hidden /> Prowadź
            </a>
            <a href={googleMapsUrl(scope.address)} target="_blank" rel="noreferrer" className={buttonClass({ size: "sm" })}>
              Google Maps
            </a>
          </div>
        )}
        <Info label="Jak dojechać / wejść" value={scope.accessNotes} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Info label="Inwestor" value={scope.investor} />
          <Info label="Wykonawca" value={scope.contractor} />
          <Info label="Początek nadzoru" value={fmtDate(scope.startDate)} />
          <Info label="Planowany koniec" value={fmtDate(scope.endDate)} />
        </div>
        <Info label="Dane do faktury" value={scope.clientDetails} />
        <Info label="Opis / zakres" value={scope.description} />
        {scope.docsUrl && (
          <a href={scope.docsUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-tap w-fit items-center gap-2 text-base font-semibold text-info underline-offset-2 hover:underline">
            <FolderOpen size={18} aria-hidden /> Folder z dokumentacją
          </a>
        )}
        {!scope.address && !scope.accessNotes && !scope.investor && (
          <p className="text-base text-muted">Uzupełnij adres, dojazd, inwestora i dane do faktury – przycisk „Edytuj”.</p>
        )}
      </Card>

      <Card className="flex flex-col gap-4 p-4 sm:p-5">
        <h3 className="text-lg font-bold">Status budowy</h3>
        {scope.deletedAt ? (
          <div className="flex flex-wrap gap-2">
            <Button icon={<RotateCcw size={18} aria-hidden />} onClick={() => m.update("scopes", scope.id, { deletedAt: null })}>
              Przywróć z kosza
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={18} aria-hidden />}
              onClick={() => {
                if (confirm(`Usunąć „${scope.name}” na zawsze razem z wizytami, zdjęciami i fakturami? Tego nie da się cofnąć.`)) {
                  m.remove("scopes", scope.id);
                  nav("/inspektor");
                }
              }}
            >
              Usuń na zawsze
            </Button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Status budowy">
              {(["planned", "active", "completed"] as const).map((s) => (
                <Button key={s} size="sm" className="whitespace-nowrap px-1" aria-pressed={scope.status === s} variant={scope.status === s ? "primary" : "secondary"} onClick={() => m.update("scopes", scope.id, { status: s })}>
                  {scopeStatusLabel[s]}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {scope.status === "completed" ? (
                <Button icon={<ArchiveRestore size={18} aria-hidden />} onClick={() => m.update("scopes", scope.id, { status: "active" })}>
                  Wznów budowę
                </Button>
              ) : (
                <Button icon={<Archive size={18} aria-hidden />} onClick={() => m.update("scopes", scope.id, { status: "completed" })}>
                  Zakończ i archiwizuj
                </Button>
              )}
              <Button
                variant="danger"
                icon={<Trash2 size={18} aria-hidden />}
                onClick={() => {
                  if (confirm(`Przenieść „${scope.name}” do kosza? Możesz ją później przywrócić.`)) {
                    m.update("scopes", scope.id, { deletedAt: now });
                    nav("/inspektor");
                  }
                }}
              >
                Usuń do kosza
              </Button>
            </div>
            <p className="text-sm text-muted">Zakończone budowy znikają z codziennego widoku, ale historia wizyt, zdjęcia i faktury zostają w archiwum.</p>
          </>
        )}
      </Card>
    </div>
  );
}
