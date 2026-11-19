import { Archive, ArchiveRestore, FolderOpen, MapPin, Navigation, Pencil, RotateCcw, Trash2 } from "lucide-react";
import { useNavigate } from "react-router";
import type { Scope } from "@el/shared";
import { scopeStatusLabel } from "@el/shared";
import { Badge, Button, Card } from "../components/ui";
import { useMutate } from "../lib/data";
import { fmtDate } from "../lib/dates";
import { useForms } from "./forms";

export const mapsUrl = (address: string) => `https://maps.apple.com/?daddr=${encodeURIComponent(address)}`;
export const googleMapsUrl = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;

function Info({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div>
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-0.5 whitespace-pre-wrap">{value}</div>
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
      <Card className="flex flex-col gap-4 p-4">
        <div className="flex items-center gap-2">
          <span className="h-4 w-4 rounded-full" style={{ background: scope.color }} />
          <span className="flex-1 text-lg font-semibold">{scope.name}</span>
          <Badge>{scope.deletedAt ? "Kosz" : scopeStatusLabel[scope.status]}</Badge>
          <Button size="sm" icon={<Pencil size={15} />} onClick={() => forms.open({ kind: "scope", scope })}>
            Edytuj
          </Button>
        </div>
        {scope.address && (
          <div className="flex flex-wrap items-center gap-2">
            <MapPin size={16} className="text-muted" />
            <span className="flex-1">{scope.address}</span>
            <a href={mapsUrl(scope.address)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-black">
              <Navigation size={16} /> Prowadź
            </a>
            <a href={googleMapsUrl(scope.address)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center rounded-xl bg-surface-2 px-3 text-sm">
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
          <a href={scope.docsUrl} target="_blank" rel="noreferrer" className="inline-flex w-fit items-center gap-2 text-sm text-sky-300 hover:underline">
            <FolderOpen size={16} /> Folder z dokumentacją
          </a>
        )}
        {!scope.address && !scope.accessNotes && !scope.investor && (
          <p className="text-sm text-muted">Uzupełnij adres, dojazd, inwestora i dane do faktury – przycisk „Edytuj”.</p>
        )}
      </Card>

      <Card className="flex flex-col gap-3 p-4">
        <div className="text-sm font-semibold uppercase tracking-wider text-muted">Status budowy</div>
        {scope.deletedAt ? (
          <div className="flex flex-wrap gap-2">
            <Button icon={<RotateCcw size={16} />} onClick={() => m.update("scopes", scope.id, { deletedAt: null })}>
              Przywróć z kosza
            </Button>
            <Button
              variant="danger"
              icon={<Trash2 size={16} />}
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
            <div className="grid grid-cols-3 gap-2">
              {(["planned", "active", "completed"] as const).map((s) => (
                <Button key={s} variant={scope.status === s ? "primary" : "secondary"} onClick={() => m.update("scopes", scope.id, { status: s })}>
                  {scopeStatusLabel[s]}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {scope.status === "completed" ? (
                <Button icon={<ArchiveRestore size={16} />} onClick={() => m.update("scopes", scope.id, { status: "active" })}>
                  Wznów budowę
                </Button>
              ) : (
                <Button icon={<Archive size={16} />} onClick={() => m.update("scopes", scope.id, { status: "completed" })}>
                  Zakończ i archiwizuj
                </Button>
              )}
              <Button
                variant="danger"
                icon={<Trash2 size={16} />}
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
            <p className="text-xs text-muted">Zakończone budowy znikają z codziennego widoku, ale historia wizyt, zdjęcia i faktury zostają w archiwum.</p>
          </>
        )}
      </Card>
    </div>
  );
}
