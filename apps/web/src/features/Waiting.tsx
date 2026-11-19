import clsx from "clsx";
import { Clock, Plus } from "lucide-react";
import { useState } from "react";
import type { WaitingItem } from "@el/shared";
import { Button, Checkbox, DisclosureButton, DueBadge, EmptyState, ListRow, ScopeTag } from "../components/ui";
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
        <span className={clsx(item.done && "line-through")}>
          <Clock size={16} className="mr-1.5 inline -translate-y-px text-muted" aria-hidden />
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
    <div className="flex flex-col gap-2">
      <div className="mb-1 flex items-center gap-3">
        <p className="flex-1 text-base text-muted">Sprawy zależne od innych – wiesz, komu się przypomnieć.</p>
        <Button size="sm" variant="primary" icon={<Plus size={20} aria-hidden />} onClick={() => forms.open({ kind: "waiting", defaults: { scopeId } })}>
          Dodaj
        </Button>
      </div>
      {open.length === 0 && (
        <EmptyState icon={<Clock />}>Na nic nie czekasz.</EmptyState>
      )}
      {open.map((w) => (
        <WaitingRow key={w.id} item={w} />
      ))}
      {done.length > 0 && (
        <DisclosureButton open={showDone} onToggle={() => setShowDone(!showDone)}>
          Załatwione ({done.length})
        </DisclosureButton>
      )}
      {showDone && done.map((w) => <WaitingRow key={w.id} item={w} />)}
    </div>
  );
}
