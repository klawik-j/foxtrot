import { useQueryClient } from "@tanstack/react-query";
import { Zap } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { Button, Field, Input } from "../components/ui";
import { api } from "../lib/api";

export function LoginPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const nav = useNavigate();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api(`/api/auth/${mode}`, { method: "POST", json: { email, password, name } });
      await qc.resetQueries();
      nav("/", { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center justify-center p-5">
      <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-4 rounded-3xl border border-line bg-surface p-6">
        <div className="mb-2 flex items-center gap-2">
          <Zap className="text-accent" fill="currentColor" />
          <span className="text-2xl font-extrabold tracking-tight">EL-VISION</span>
        </div>
        <p className="text-sm text-muted">{mode === "login" ? "Zaloguj się, aby zobaczyć swoje budowy, zadania i kalendarz." : "Utwórz konto. Dane będą dostępne na iPhonie, iPadzie i Macu."}</p>
        {mode === "register" && (
          <Field label="Imię">
            <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </Field>
        )}
        <Field label="E-mail">
          <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
        </Field>
        <Field label="Hasło">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} required />
        </Field>
        {error && <p className="text-sm text-red-300">{error}</p>}
        <Button type="submit" variant="primary" disabled={busy}>
          {mode === "login" ? "Zaloguj" : "Utwórz konto"}
        </Button>
        <button type="button" className="text-sm text-muted hover:text-fg" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Nie masz konta? Załóż je" : "Masz już konto? Zaloguj się"}
        </button>
      </form>
    </div>
  );
}
