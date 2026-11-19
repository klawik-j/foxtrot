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
    <div className="flex flex-col gap-5">
      <PageTitle title="Listy to do" />
      <ScopeFilter scopes={scopes} hidden={hidden} onChange={setHidden} />
      <AllTasks scopeIds={visible} />
    </div>
  );
}
