import { useQueryClient } from "@tanstack/react-query";
import { Zap } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { Button, Field, Input } from "../components/ui";
import { GoogleSignInButton } from "../components/GoogleSignIn";
import { api } from "../lib/api";

export function LoginPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [googleError, setGoogleError] = useState("");
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  const nav = useNavigate();

  const signInWithGoogle = async (credential: string) => {
    setBusy(true);
    setGoogleError("");
    try {
      await api("/api/auth/google", { method: "POST", json: { credential } });
      await qc.resetQueries();
      nav("/", { replace: true });
    } catch (err) {
      setGoogleError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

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
    <div className="flex min-h-dvh flex-col lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
      {/* Hi-vis brand band – the one loud element of the app */}
      <div className="relative flex flex-col justify-end overflow-hidden bg-accent px-6 pb-8 pt-[calc(env(safe-area-inset-top)+2.5rem)] text-on-accent lg:justify-between lg:p-14">
        <span
          className="absolute inset-x-0 top-0 h-3 lg:h-4"
          style={{ backgroundImage: "repeating-linear-gradient(-45deg, var(--color-on-accent) 0 14px, transparent 14px 28px)" }}
          aria-hidden
        />
        <div className="flex items-center gap-2" translate="no">
          <Zap size={30} fill="currentColor" aria-hidden />
          <span className="text-3xl font-extrabold tracking-tight lg:text-4xl">EL-VISION</span>
        </div>
        <p className="mt-3 max-w-md text-lg font-semibold leading-snug lg:text-3xl lg:leading-tight">Nadzór instalacji elektrycznych – budowy, wizyty, usterki i biuro w jednym miejscu.</p>
      </div>

      <div className="flex flex-1 items-start justify-center px-5 py-8 pb-[max(2rem,env(safe-area-inset-bottom))] sm:items-center lg:p-14">
        <form onSubmit={submit} className="flex w-full max-w-sm flex-col gap-5">
          <div>
            <h1 className="text-3xl font-extrabold leading-none tracking-tight">{mode === "login" ? "Zaloguj się" : "Utwórz konto"}</h1>
            <p className="mt-2 text-base text-muted">
              {mode === "login" ? "Zobacz swoje budowy, zadania i kalendarz." : "Dane będą dostępne na iPhonie, iPadzie i Macu."}
            </p>
          </div>
          {mode === "register" && (
            <Field label="Imię">
              <Input name="name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" autoCapitalize="words" />
            </Field>
          )}
          <Field label="E-mail">
            <Input
              type="email"
              name="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete={mode === "login" ? "username" : "email"}
              placeholder="ty@firma.pl"
              aria-invalid={!!error || undefined}
              required
            />
          </Field>
          <Field label="Hasło" error={error || undefined}>
            <Input
              type="password"
              name="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              aria-invalid={!!error || undefined}
              required
            />
          </Field>
          <Button type="submit" variant="primary" busy={busy} className="w-full">
            {busy ? (mode === "login" ? "Logowanie…" : "Tworzenie konta…") : mode === "login" ? "Zaloguj" : "Utwórz konto"}
          </Button>
          <GoogleSignInButton mode={mode} onCredential={signInWithGoogle} onError={setGoogleError} />
          {googleError && (
            <p role="alert" className="-mt-2 text-center text-sm font-medium text-danger">
              {googleError}
            </p>
          )}
          <button
            type="button"
            className="min-h-tap text-base font-semibold text-fg underline-offset-4 hover:underline"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
              setGoogleError("");
            }}
          >
            {mode === "login" ? "Nie masz konta? Załóż je" : "Masz już konto? Zaloguj się"}
          </button>
          <nav className="flex justify-center gap-4 text-sm text-muted" aria-label="Informacje prawne">
            <Link to="/privacy" className="underline-offset-4 hover:underline">
              Polityka prywatności
            </Link>
            <Link to="/terms" className="underline-offset-4 hover:underline">
              Regulamin
            </Link>
          </nav>
        </form>
      </div>
    </div>
  );
}
