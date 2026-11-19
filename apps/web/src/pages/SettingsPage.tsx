import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ClipboardCheck, Copy, LogOut, Plus, RefreshCw, Smartphone, User } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import type { ChecklistTemplate } from "@el/shared";
import { Button, Card, Field, Input, PageTitle, Section } from "../components/ui";
import { api } from "../lib/api";
import { useData, useMutate } from "../lib/data";
import { useToast } from "../lib/toast";
import { TemplateForm, TemplatesList } from "../features/Checklists";

export function SettingsPage() {
  const d = useData();
  const m = useMutate();
  const qc = useQueryClient();
  const nav = useNavigate();
  const toast = useToast();
  const [name, setName] = useState(d.user.name);
  const [tpl, setTpl] = useState<ChecklistTemplate | "new" | null>(null);
  const icsUrl = `${window.location.origin}/api/calendar/${d.user.icsToken}.ics`;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.push("Skopiowano");
    } catch {
      prompt("Skopiuj adres:", text);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PageTitle title="Ustawienia" />

      <Section title={<span className="flex items-center gap-2"><User size={16} /> Konto</span>}>
        <Card className="flex flex-col gap-4 p-4">
          <div className="text-sm text-muted">Zalogowano jako {d.user.email}</div>
          <Field label="Imię (w nagłówku i raportach)">
            <div className="flex gap-2">
              <Input value={name} onChange={(e) => setName(e.target.value)} />
              <Button
                disabled={!name.trim() || name === d.user.name}
                onClick={async () => {
                  await api("/api/auth/me", { method: "PATCH", json: { name } });
                  m.refresh();
                  toast.push("Zapisano");
                }}
              >
                Zapisz
              </Button>
            </div>
          </Field>
          <Button
            variant="danger"
            className="self-start"
            icon={<LogOut size={16} />}
            onClick={async () => {
              await api("/api/auth/logout", { method: "POST" });
              qc.clear();
              nav("/login");
            }}
          >
            Wyloguj
          </Button>
        </Card>
      </Section>

      <Section title={<span className="flex items-center gap-2"><CalendarDays size={16} /> Kalendarz Google</span>}>
        <Card className="flex flex-col gap-3 p-4 text-sm">
          <p>
            Wszystkie spotkania, wizyty i terminy zadań (biuro i budowy) są dostępne jako subskrypcja kalendarza. W Kalendarzu Google wybierz
            <b> Inne kalendarze → + → Z adresu URL</b> i wklej poniższy adres. Na iPhonie: <b>Ustawienia → Kalendarz → Konta → Dodaj subskrypcję</b>.
          </p>
          <div className="flex gap-2">
            <Input readOnly value={icsUrl} onFocus={(e) => e.target.select()} className="font-mono text-xs" />
            <Button icon={<Copy size={16} />} onClick={() => copy(icsUrl)}>
              Kopiuj
            </Button>
          </div>
          <p className="text-xs text-muted">
            Google odświeża subskrypcje co kilka godzin. Pojedyncze spotkanie możesz też od razu dodać przyciskiem „Google Calendar” w jego edycji. Adres działa, gdy aplikacja jest dostępna w internecie (po wdrożeniu).
          </p>
          <Button
            size="sm"
            variant="ghost"
            className="self-start"
            icon={<RefreshCw size={15} />}
            onClick={async () => {
              if (!confirm("Wygenerować nowy adres? Stary przestanie działać.")) return;
              await api("/api/auth/me", { method: "PATCH", json: { regenerateIcs: true } });
              m.refresh();
            }}
          >
            Nowy adres
          </Button>
        </Card>
      </Section>

      <Section
        title={<span className="flex items-center gap-2"><ClipboardCheck size={16} /> Szablony checklist</span>}
        actions={
          <Button size="sm" icon={<Plus size={16} />} onClick={() => setTpl("new")}>
            Szablon
          </Button>
        }
      >
        <TemplatesList onEdit={setTpl} />
      </Section>

      <Section title={<span className="flex items-center gap-2"><Smartphone size={16} /> Aplikacja na iPhonie i iPadzie</span>}>
        <Card className="p-4 text-sm">
          Otwórz tę stronę w Safari → przycisk <b>Udostępnij</b> → <b>Do ekranu początkowego</b>. EL-VISION uruchomi się jak zwykła aplikacja, na pełnym ekranie. Na Macu: Safari → Plik → <b>Dodaj do Docka</b>.
        </Card>
      </Section>

      <p className="text-center text-xs text-muted">EL-VISION · wersja {__APP_VERSION__}</p>

      {tpl && (
        <TemplateForm
          template={tpl === "new" ? undefined : tpl}
          onClose={() => setTpl(null)}
          onSave={(n, items) => {
            if (tpl === "new") m.create("checklistTemplates", { name: n, items });
            else m.update("checklistTemplates", tpl.id, { name: n, items });
            setTpl(null);
          }}
          onDelete={tpl !== "new" ? () => (m.remove("checklistTemplates", tpl.id), setTpl(null)) : undefined}
        />
      )}
    </div>
  );
}
