import clsx from "clsx";
import { Briefcase, CalendarDays, HardHat, Home, ListTodo, Plus, RefreshCw, Search, Settings, Zap } from "lucide-react";
import { useIsFetching } from "@tanstack/react-query";
import { Link, Outlet, useLocation, useMatch } from "react-router";
import { useData, useMutate } from "../lib/data";
import { liveScopes, officeOf } from "../lib/model";
import { useForms } from "../features/forms";
import { buttonClass, iconButtonClass } from "./ui";

export function useCurrentScopeId() {
  const m = useMatch("/s/:scopeId/*");
  return m?.params.scopeId;
}

function Brand() {
  return (
    <Link to="/" className="flex min-h-tap items-center gap-2 rounded-control pr-2" translate="no" aria-label="EL-VISION – start">
      <span className="flex size-8 items-center justify-center rounded-tag bg-accent text-on-accent" aria-hidden>
        <Zap size={18} fill="currentColor" />
      </span>
      <span className="text-xl font-extrabold tracking-tight">EL-VISION</span>
    </Link>
  );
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
  const sites = liveScopes(d).filter((s) => s.kind === "site" && s.status === "active");

  const nav = [
    { to: "/", label: "Start", icon: Home, active: loc.pathname === "/" },
    { to: `/s/${office.id}`, label: "Biuro", icon: Briefcase, active: inOffice },
    { to: "/inspektor", label: "Inspektor", icon: HardHat, active: loc.pathname === "/inspektor" || inSite },
    { to: "/kalendarz", label: "Kalendarz", icon: CalendarDays, active: loc.pathname === "/kalendarz" },
    { to: "/zadania", label: "Zadania", icon: ListTodo, active: loc.pathname === "/zadania" },
  ];
  const quickAdd = () => forms.open({ kind: "quick", scopeId });
  const refreshBtn = (
    <button type="button" onClick={() => refresh()} className={iconButtonClass()} aria-label="Odśwież dane" title="Odśwież dane">
      <RefreshCw size={20} className={fetching ? "animate-spin" : ""} aria-hidden />
    </button>
  );

  return (
    <div className="min-h-dvh">
      <a
        href="#main"
        className="sr-only z-[60] rounded-control bg-accent px-4 py-3 font-semibold text-on-accent focus:not-sr-only focus:fixed focus:left-3 focus:top-[calc(env(safe-area-inset-top)+0.5rem)]"
      >
        Przejdź do treści
      </a>

      {/* Desktop sidebar */}
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-sidebar flex-col gap-6 border-r border-line bg-surface px-4 py-5 lg:flex">
        <Brand />
        <button type="button" onClick={quickAdd} className={buttonClass({ variant: "primary", className: "w-full" })}>
          <Plus size={20} strokeWidth={2.5} aria-hidden /> Dodaj
        </button>
        <nav aria-label="Główna" className="flex flex-col gap-1">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              aria-current={n.active ? "page" : undefined}
              className={clsx(
                "flex min-h-tap items-center gap-3 rounded-control px-3 text-base font-semibold transition-[background-color,color] duration-150",
                n.active ? "bg-fg text-bg" : "text-fg hover:bg-surface-3",
              )}
            >
              <n.icon size={20} aria-hidden />
              {n.label}
            </Link>
          ))}
        </nav>
        {sites.length > 0 && (
          <nav aria-label="Budowy w trakcie" className="-mx-1 flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-1">
            <h2 className="px-3 pb-1 text-sm font-semibold text-muted">Budowy w trakcie</h2>
            {sites.map((s) => (
              <Link
                key={s.id}
                to={`/s/${s.id}`}
                aria-current={scopeId === s.id ? "page" : undefined}
                className={clsx("flex min-h-tap items-center gap-2.5 rounded-control px-3 text-sm font-medium", scopeId === s.id ? "bg-surface-3 text-fg" : "text-fg hover:bg-surface-2")}
              >
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: s.color }} aria-hidden />
                <span className="truncate">{s.name}</span>
              </Link>
            ))}
          </nav>
        )}
        <div className="mt-auto flex items-center gap-1 border-t border-line pt-3">
          <Link to="/szukaj" className={iconButtonClass(loc.pathname === "/szukaj" ? "bg-surface-3 text-fg" : undefined)} aria-label="Szukaj" title="Szukaj">
            <Search size={20} aria-hidden />
          </Link>
          {refreshBtn}
          <Link to="/ustawienia" className={iconButtonClass(loc.pathname === "/ustawienia" ? "bg-surface-3 text-fg" : undefined)} aria-label="Ustawienia" title="Ustawienia">
            <Settings size={20} aria-hidden />
          </Link>
          <span className="ml-auto text-xs text-muted">v {__APP_VERSION__.slice(0, 10)}</span>
        </div>
      </aside>

      {/* Phone / tablet header */}
      <header className="no-print sticky top-0 z-30 border-b border-line bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex h-16 max-w-content items-center gap-1 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(0.5rem,env(safe-area-inset-right))] sm:pl-6 sm:pr-4">
          <Brand />
          <div className="ml-auto flex items-center gap-1">
            <Link to="/szukaj" className={iconButtonClass()} aria-label="Szukaj" title="Szukaj">
              <Search size={22} aria-hidden />
            </Link>
            {refreshBtn}
            <Link to="/ustawienia" className={iconButtonClass()} aria-label="Ustawienia" title="Ustawienia">
              <Settings size={22} aria-hidden />
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="mx-auto w-full max-w-content px-[max(1rem,env(safe-area-inset-left))] pb-[calc(var(--spacing-nav)+6rem+env(safe-area-inset-bottom))] pt-6 outline-none sm:px-6 lg:pb-16 lg:pl-[calc(var(--spacing-sidebar)+2.5rem)] lg:pr-10 lg:pt-10 xl:max-w-none xl:pr-12 2xl:pl-[calc(var(--spacing-sidebar)+4rem)]"
      >
        <div className="mx-auto w-full xl:max-w-content">
          <Outlet />
        </div>
      </main>

      <button
        type="button"
        onClick={quickAdd}
        className="no-print fixed bottom-[calc(var(--spacing-nav)+1rem+env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-40 flex size-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-fab transition-transform duration-150 active:scale-95 sm:right-6 lg:hidden"
        aria-label="Szybkie dodawanie"
        title="Szybkie dodawanie"
      >
        <Plus size={28} strokeWidth={2.5} aria-hidden />
      </button>

      <nav aria-label="Główna" className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid h-nav max-w-xl grid-cols-5 px-[env(safe-area-inset-left)]">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              aria-current={n.active ? "page" : undefined}
              className={clsx("relative flex flex-col items-center justify-center gap-1 text-xs font-semibold", n.active ? "text-fg" : "text-muted hover:text-fg")}
            >
              <span className={clsx("flex h-8 w-14 items-center justify-center rounded-full transition-[background-color] duration-150", n.active && "bg-accent text-on-accent")}>
                <n.icon size={22} aria-hidden />
              </span>
              {n.label}
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
