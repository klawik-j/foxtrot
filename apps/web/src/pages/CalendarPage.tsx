import { PageTitle } from "../components/ui";
import { ScopeFilter } from "../components/ScopeFilter";
import { useData } from "../lib/data";
import { liveScopes } from "../lib/model";
import { useStoredState } from "../lib/useStoredState";
import { CalendarView } from "../features/CalendarView";

export function CalendarPage() {
  const d = useData();
  const scopes = liveScopes(d);
  const [hidden, setHidden] = useStoredState<string[]>("cal-hidden", []);
  const [showTasks, setShowTasks] = useStoredState("cal-tasks", true);
  const visible = scopes.filter((s) => !hidden.includes(s.id)).map((s) => s.id);
  return (
    <div className="flex flex-col gap-3">
      <PageTitle
        title="KALENDARZ"
        actions={
          <label className="flex items-center gap-2 text-sm text-muted">
            <input type="checkbox" checked={showTasks} onChange={(e) => setShowTasks(e.target.checked)} className="h-4 w-4 accent-[var(--color-accent)]" />
            Terminy zadań
          </label>
        }
      />
      <ScopeFilter scopes={scopes} hidden={hidden} onChange={setHidden} />
      <CalendarView scopeIds={visible} showTasks={showTasks} />
    </div>
  );
}
