import { Navigate, Route, Routes } from "react-router";
import { Loader2, WifiOff } from "lucide-react";
import { Button } from "./components/ui";
import { Layout } from "./components/Layout";
import { FormsProvider } from "./features/forms";
import { useAppDataQuery } from "./lib/data";
import { officeOf } from "./lib/model";
import { useData } from "./lib/data";
import { LoginPage } from "./pages/LoginPage";
import { PrivacyPage, TermsPage } from "./pages/LegalPages";
import { HomePage } from "./pages/HomePage";
import { SitesPage } from "./pages/SitesPage";
import { ScopePage } from "./pages/ScopePage";
import { VisitPage } from "./pages/VisitPage";
import { VisitReportPage } from "./pages/VisitReportPage";
import { CalendarPage } from "./pages/CalendarPage";
import { TodosPage } from "./pages/TodosPage";
import { SearchPage } from "./pages/SearchPage";
import { SettingsPage } from "./pages/SettingsPage";

function DataGate({ children }: { children: React.ReactNode }) {
  const q = useAppDataQuery();
  if ((q.error as { status?: number } | null)?.status === 401) return <Navigate to="/login" replace />;
  if (q.isPending)
    return (
      <div role="status" className="flex min-h-dvh flex-col items-center justify-center gap-3 text-base text-muted">
        <Loader2 className="animate-spin" size={28} aria-hidden />
        Wczytywanie danych…
      </div>
    );
  if (!q.data)
    return (
      <div role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
        <WifiOff size={32} className="text-muted" aria-hidden />
        <p className="max-w-xs text-base">Nie udało się wczytać danych. Sprawdź połączenie z internetem i spróbuj ponownie.</p>
        <Button variant="primary" busy={q.isFetching} onClick={() => q.refetch()}>
          Spróbuj ponownie
        </Button>
      </div>
    );
  return <>{children}</>;
}

function OfficeRedirect() {
  const d = useData();
  return <Navigate to={`/s/${officeOf(d).id}`} replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/privacy" element={<PrivacyPage />} />
      <Route path="/terms" element={<TermsPage />} />
      <Route
        path="/s/:scopeId/wizyty/:visitId/raport"
        element={
          <DataGate>
            <VisitReportPage />
          </DataGate>
        }
      />
      <Route
        element={
          <DataGate>
            <FormsProvider>
              <Layout />
            </FormsProvider>
          </DataGate>
        }
      >
        <Route index element={<HomePage />} />
        <Route path="biuro" element={<OfficeRedirect />} />
        <Route path="inspektor" element={<SitesPage />} />
        <Route path="s/:scopeId/wizyty/:visitId" element={<VisitPage />} />
        <Route path="s/:scopeId/:section?" element={<ScopePage />} />
        <Route path="kalendarz" element={<CalendarPage />} />
        <Route path="zadania" element={<TodosPage />} />
        <Route path="szukaj" element={<SearchPage />} />
        <Route path="ustawienia" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
