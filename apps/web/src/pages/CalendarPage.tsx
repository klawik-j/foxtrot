import { PageTitle } from "../components/ui";
import { ScopeFilter } from "../components/ScopeFilter";
import { ToggleRow } from "../components/formParts";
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
    <div className="flex flex-col gap-5">
      <PageTitle title="Kalendarz" actions={<ToggleRow checked={showTasks} onChange={setShowTasks} label="Terminy zadań" />} />
      <ScopeFilter scopes={scopes} hidden={hidden} onChange={setHidden} />
      <CalendarView scopeIds={visible} showTasks={showTasks} />
    </div>
  );
}
