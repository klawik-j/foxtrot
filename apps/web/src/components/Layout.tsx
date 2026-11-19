import clsx from "clsx";
import { Briefcase, CalendarDays, HardHat, Home, ListTodo, Plus, RefreshCw, Search, Settings, Zap } from "lucide-react";
import { useIsFetching } from "@tanstack/react-query";
import { Link, NavLink, Outlet, useLocation, useMatch } from "react-router";
import { useData, useMutate } from "../lib/data";
import { officeOf } from "../lib/model";
import { useForms } from "../features/forms";

export function useCurrentScopeId() {
  const m = useMatch("/s/:scopeId/*");
  return m?.params.scopeId;
}

export function Layout() {
  const d = useData();
  const office = officeOf(d);
  const forms = useForms();
  const scopeId = useCurrentScopeId();
  const fetching = useIsFetching();
  const { refresh } = useMutate();
  const loc = useLocation();
  const inOffice = scopeId === office.id;
  const inSite = !!scopeId && !inOffice;

  const nav = [
    { to: "/", label: "Start", icon: Home, active: loc.pathname === "/" },
    { to: `/s/${office.id}`, label: "Biuro", icon: Briefcase, active: inOffice },
    { to: "/inspektor", label: "Inspektor", icon: HardHat, active: loc.pathname === "/inspektor" || inSite },
    { to: "/kalendarz", label: "Kalendarz", icon: CalendarDays, active: loc.pathname === "/kalendarz" },
    { to: "/zadania", label: "Zadania", icon: ListTodo, active: loc.pathname === "/zadania" },
  ];

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col">
      <header className="no-print sticky top-0 z-30 border-b border-line/70 bg-bg/85 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="flex h-14 items-center gap-2 px-4">
          <Link to="/" className="flex items-center gap-1.5">
            <Zap className="text-accent" size={22} fill="currentColor" />
            <span className="text-lg font-extrabold tracking-tight">EL-VISION</span>
          </Link>
          <nav className="ml-6 hidden items-center gap-1 md:flex">
            {nav.slice(1).map((n) => (
              <NavLink key={n.to} to={n.to} className={clsx("rounded-lg px-3 py-1.5 text-sm font-medium", n.active ? "bg-surface-2 text-fg" : "text-muted hover:text-fg")}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <Link to="/szukaj" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg" aria-label="Szukaj">
              <Search size={20} />
            </Link>
            <button onClick={() => refresh()} className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg" aria-label="Odśwież dane" title="Odśwież dane">
              <RefreshCw size={19} className={fetching ? "animate-spin" : ""} />
            </button>
            <Link to="/ustawienia" className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-surface-2 hover:text-fg" aria-label="Ustawienia">
              <Settings size={20} />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 pb-36 pt-5 md:pb-24">
        <Outlet />
      </main>

      <footer className="no-print hidden px-4 pb-6 text-center text-xs text-muted/60 md:block">EL-VISION · wersja {__APP_VERSION__}</footer>

      <button
        onClick={() => forms.open({ kind: "quick", scopeId })}
        className="no-print fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-5 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-black shadow-xl shadow-black/40 transition active:scale-95 md:bottom-8 md:right-8"
        aria-label="Szybkie dodawanie"
        title="Szybkie dodawanie"
      >
        <Plus size={28} strokeWidth={2.5} />
      </button>

      <nav className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        <div className="grid grid-cols-5">
          {nav.map((n) => (
            <Link key={n.to} to={n.to} className={clsx("flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium", n.active ? "text-accent" : "text-muted")}>
              <n.icon size={22} />
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
