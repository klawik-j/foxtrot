import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { api } from "../lib/api";

type GsiButtonOptions = {
  type: "standard";
  theme: "outline";
  size: "large";
  text: "signin_with" | "signup_with";
  shape: "rectangular";
  logo_alignment: "left";
  width: number;
  locale: string;
};

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: "popup"; auto_select?: boolean }): void;
          renderButton(el: HTMLElement, o: GsiButtonOptions): void;
        };
      };
    };
  }
}

let gsiScript: Promise<void> | undefined;
function loadGsi() {
  gsiScript ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => {
      gsiScript = undefined;
      reject(new Error("Nie udało się wczytać logowania Google"));
    };
    document.head.appendChild(s);
  });
  return gsiScript;
}

// GSI must be initialized once per page; the latest callback is swapped in instead.
let initializedFor: string | undefined;
let onCredential: (credential: string) => void = () => {};

/** "Sign in with Google" button; renders nothing when the server has no Google client configured. */
export function GoogleSignInButton({ mode, onCredential: handle, onError }: { mode: "login" | "register"; onCredential: (credential: string) => void; onError: (message: string) => void }) {
  const config = useQuery({ queryKey: ["auth-config"], queryFn: () => api<{ googleClientId: string | null }>("/api/auth/config"), staleTime: Infinity });
  const clientId = config.data?.googleClientId;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    onCredential = handle;
  });

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadGsi()
      .then(() => {
        const el = ref.current;
        const gsi = window.google?.accounts.id;
        if (cancelled || !el || !gsi) return;
        if (initializedFor !== clientId) {
          gsi.initialize({ client_id: clientId, callback: (r) => onCredential(r.credential), ux_mode: "popup", auto_select: false });
          initializedFor = clientId;
        }
        el.replaceChildren();
        gsi.renderButton(el, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: mode === "register" ? "signup_with" : "signin_with",
          shape: "rectangular",
          logo_alignment: "left",
          width: Math.min(400, Math.max(200, Math.round(el.clientWidth))),
          locale: "pl",
        });
      })
      .catch((err: Error) => !cancelled && onError(err.message));
    return () => {
      cancelled = true;
    };
  }, [clientId, mode, onError]);

  if (!clientId) return null;
  return (
    <>
      <div className="flex items-center gap-3 text-sm text-muted" aria-hidden>
        <span className="h-px flex-1 bg-line" />
        lub
        <span className="h-px flex-1 bg-line" />
      </div>
      {/* Light color-scheme keeps Google's iframe transparent on the dark theme. */}
      <div ref={ref} className="flex min-h-11 w-full justify-center" style={{ colorScheme: "light" }} />
    </>
  );
}
