import clsx from "clsx";
import { ChevronDown, ChevronRight, Clock, Plus } from "lucide-react";
import { useState } from "react";
import type { WaitingItem } from "@el/shared";
import { Button, Checkbox, DueBadge, EmptyState, ListRow, ScopeTag } from "../components/ui";
import { useData, useMutate } from "../lib/data";
import { scopeById } from "../lib/model";
import { useForms } from "./forms";

export function WaitingRow({ item, showScope }: { item: WaitingItem; showScope?: boolean }) {
  const d = useData();
  const m = useMutate();
  const forms = useForms();
  const scope = scopeById(d, item.scopeId);
  return (
    <ListRow
      muted={item.done}
      stripe={showScope ? scope?.color : undefined}
      onClick={() => forms.open({ kind: "waiting", item })}
      leading={<Checkbox checked={item.done} color={scope?.color} onChange={(v) => m.update("waiting", item.id, { done: v })} label="Otrzymane" />}
      title={
        <span className={clsx(item.done && "text-muted line-through")}>
          <Clock size={14} className="mr-1.5 inline -translate-y-px text-muted" />
          {item.what}
        </span>
      }
      meta={
        <>
          <DueBadge date={item.dueDate} done={item.done} hideEmpty />
          {showScope && <ScopeTag scope={scope} />}
          {item.fromWhom && <span>od: {item.fromWhom}</span>}
        </>
      }
    />
  );
}

export function WaitingSection({ scopeId }: { scopeId: string }) {
  const d = useData();
  const forms = useForms();
  const [showDone, setShowDone] = useState(false);
  const items = d.waiting.filter((w) => w.scopeId === scopeId).sort((a, b) => (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999"));
  const open = items.filter((w) => !w.done);
  const done = items.filter((w) => w.done);
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <p className="flex-1 text-sm text-muted">Sprawy zależne od innych – wiesz, komu się przypomnieć.</p>
        <Button size="sm" variant="primary" icon={<Plus size={16} />} onClick={() => forms.open({ kind: "waiting", defaults: { scopeId } })}>
          Dodaj
        </Button>
      </div>
      {open.length === 0 && (
        <EmptyState>
          <Clock className="mx-auto mb-2" /> Na nic nie czekasz.
        </EmptyState>
      )}
      {open.map((w) => (
        <WaitingRow key={w.id} item={w} />
      ))}
      {done.length > 0 && (
        <button className="flex items-center gap-1 self-start text-sm text-muted hover:text-fg" onClick={() => setShowDone(!showDone)}>
          {showDone ? <ChevronDown size={16} /> : <ChevronRight size={16} />} Załatwione ({done.length})
        </button>
      )}
      {showDone && done.map((w) => <WaitingRow key={w.id} item={w} />)}
    </div>
  );
}
