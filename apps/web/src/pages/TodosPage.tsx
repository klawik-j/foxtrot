import { PageTitle } from "../components/ui";
import { ScopeFilter } from "../components/ScopeFilter";
import { useData } from "../lib/data";
import { liveScopes } from "../lib/model";
import { useStoredState } from "../lib/useStoredState";
import { AllTasks } from "../features/Tasks";

export function TodosPage() {
  const d = useData();
  const scopes = liveScopes(d);
  const [hidden, setHidden] = useStoredState<string[]>("todo-hidden", []);
  const visible = scopes.filter((s) => !hidden.includes(s.id)).map((s) => s.id);
  return (
    <div className="flex flex-col gap-3">
      <PageTitle title="LISTY TO DO" />
      <ScopeFilter scopes={scopes} hidden={hidden} onChange={setHidden} />
      <div className="w-full max-w-3xl">
        <AllTasks scopeIds={visible} />
      </div>
    </div>
  );
}
