import { useQueryClient } from "@tanstack/react-query";
import { CalendarDays, ClipboardCheck, Copy, LogOut, Palette, Plus, RefreshCw, Smartphone, User } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import type { ChecklistTemplate } from "@el/shared";
import { Button, Card, Chips, Field, Input, PageTitle, Section } from "../components/ui";
import { api } from "../lib/api";
import { useData, useMutate } from "../lib/data";
import { useTheme, type ThemePref } from "../lib/theme";
import { useToast } from "../lib/toast";
import { TemplateForm, TemplatesList } from "../features/Checklists";

const titled = (Icon: typeof User, text: string) => (
  <span className="flex items-center gap-2">
    <Icon size={20} aria-hidden /> {text}
  </span>
);

export function SettingsPage() {
  const d = useData();
  const m = useMutate();
  const qc = useQueryClient();
  const nav = useNavigate();
  const toast = useToast();
  const [name, setName] = useState(d.user.name);
  const [saving, setSaving] = useState(false);
  const [tpl, setTpl] = useState<ChecklistTemplate | "new" | null>(null);
  const [theme, setTheme] = useTheme();
  const icsUrl = `${window.location.origin}/api/calendar/${d.user.icsToken}.ics`;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.push("Skopiowano adres");
    } catch {
      prompt("Skopiuj adres:", text);
    }
  };

  const saveName = async () => {
    if (!name.trim() || name === d.user.name) return;
    setSaving(true);
    try {
      await api("/api/auth/me", { method: "PATCH", json: { name } });
      m.refresh();
      toast.push("Zapisano imię");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-8">
      <PageTitle title="Ustawienia" />

      <div className="grid gap-8 lg:grid-cols-2 lg:items-start lg:gap-x-8">
        <div className="flex min-w-0 flex-col gap-8">
          <Section title={titled(User, "Konto")}>
            <Card className="flex flex-col gap-5 p-4 sm:p-5">
              <p className="text-base text-muted">
                Zalogowano jako <span className="font-semibold text-fg">{d.user.email}</span>
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void saveName();
                }}
              >
                <Field label="Imię (w nagłówku i raportach)">
                  <div className="flex gap-2">
                    <Input name="name" autoComplete="name" autoCapitalize="words" value={name} onChange={(e) => setName(e.target.value)} />
                    <Button type="submit" busy={saving} disabled={!name.trim() || name === d.user.name}>
                      {saving ? "Zapisywanie…" : "Zapisz"}
                    </Button>
                  </div>
                </Field>
              </form>
              <Button
                variant="danger"
                className="self-start"
                icon={<LogOut size={18} aria-hidden />}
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

          <Section title={titled(Palette, "Wygląd")}>
            <Card className="flex flex-col gap-3 p-4 sm:p-5">
              <p className="text-base text-muted">Jasny motyw lepiej czytać w słońcu na budowie, ciemny – wieczorem.</p>
              <Chips<ThemePref>
                label="Motyw"
                value={theme}
                onChange={setTheme}
                options={[
                  { value: "system", label: "Jak w systemie" },
                  { value: "light", label: "Jasny" },
                  { value: "dark", label: "Ciemny" },
                ]}
              />
            </Card>
          </Section>

          <Section title={titled(Smartphone, "Aplikacja na iPhonie i iPadzie")}>
            <Card className="p-4 text-base leading-relaxed sm:p-5">
              Otwórz tę stronę w Safari → przycisk <b>Udostępnij</b> → <b>Do ekranu początkowego</b>. EL-VISION uruchomi się jak zwykła aplikacja, na pełnym ekranie. Na Macu: Safari → Plik → <b>Dodaj do Docka</b>.
            </Card>
          </Section>
        </div>

        <div className="flex min-w-0 flex-col gap-8">
          <Section title={titled(CalendarDays, "Kalendarz Google")}>
            <Card className="flex flex-col gap-4 p-4 text-base leading-relaxed sm:p-5">
              <p>
                Wszystkie spotkania, wizyty i terminy zadań (biuro i budowy) są dostępne jako subskrypcja kalendarza. W Kalendarzu Google wybierz
                <b> Inne kalendarze → + → Z adresu URL</b> i wklej poniższy adres. Na iPhonie: <b>Ustawienia → Kalendarz → Konta → Dodaj subskrypcję</b>.
              </p>
              <Field label="Adres subskrypcji">
                <div className="flex gap-2">
                  <Input readOnly value={icsUrl} onFocus={(e) => e.target.select()} className="text-sm" spellCheck={false} />
                  <Button icon={<Copy size={18} aria-hidden />} onClick={() => copy(icsUrl)}>
                    Kopiuj
                  </Button>
                </div>
              </Field>
              <p className="text-sm text-muted">
                Google odświeża subskrypcje co kilka godzin. Pojedyncze spotkanie możesz też od razu dodać przyciskiem „Google Calendar” w jego edycji. Adres działa, gdy aplikacja jest dostępna w internecie (po wdrożeniu).
              </p>
              <Button
                size="sm"
                variant="ghost"
                className="self-start"
                icon={<RefreshCw size={18} aria-hidden />}
                onClick={async () => {
                  if (!confirm("Wygenerować nowy adres? Stary przestanie działać.")) return;
                  await api("/api/auth/me", { method: "PATCH", json: { regenerateIcs: true } });
                  m.refresh();
                }}
              >
                Wygeneruj nowy adres
              </Button>
            </Card>
          </Section>

          <Section
            title={titled(ClipboardCheck, "Szablony checklist")}
            actions={
              <Button size="sm" icon={<Plus size={20} aria-hidden />} onClick={() => setTpl("new")}>
                Szablon
              </Button>
            }
          >
            <TemplatesList onEdit={setTpl} />
          </Section>
        </div>
      </div>

      <p className="text-center text-sm text-muted">EL-VISION · wersja {__APP_VERSION__}</p>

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
