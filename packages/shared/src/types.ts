import type { z } from "zod";
import type { entitySchemas, EntityName } from "./schemas";

type DbShape<O> = { [K in keyof O]-?: undefined extends O[K] ? Exclude<O[K], undefined> | null : O[K] };

export interface BaseRow {
  id: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
}

export type RowOf<E extends EntityName> = BaseRow & Omit<DbShape<z.output<(typeof entitySchemas)[E]>>, "id">;
export type InputOf<E extends EntityName> = z.input<(typeof entitySchemas)[E]>;

export type Scope = RowOf<"scopes">;
export type TaskList = RowOf<"taskLists">;
export type Task = RowOf<"tasks">;
export type CalEvent = RowOf<"events">;
export type Visit = RowOf<"visits">;
export type Defect = RowOf<"defects">;
export type DefectEvent = RowOf<"defectEvents">;
export type WaitingItem = RowOf<"waiting">;
export type ChecklistTemplate = RowOf<"checklistTemplates">;
export type Checklist = RowOf<"checklists">;
export type ChecklistItem = Checklist["items"][number];
export type Contact = RowOf<"contacts">;
export type Invoice = RowOf<"invoices">;
export type DocumentLink = RowOf<"documents">;
export type Note = RowOf<"notes">;

export interface FileRow extends BaseRow {
  scopeId: string | null;
  visitId: string | null;
  defectId: string | null;
  invoiceId: string | null;
  parentId: string | null;
  role: "photo" | "before" | "after" | "invoice" | "attachment" | "annotated";
  name: string;
  mime: string;
  size: number;
  caption: string | null;
  width: number | null;
  height: number | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  icsToken: string;
}

export interface AppData {
  user: User;
  scopes: Scope[];
  taskLists: TaskList[];
  tasks: Task[];
  events: CalEvent[];
  visits: Visit[];
  defects: Defect[];
  defectEvents: DefectEvent[];
  waiting: WaitingItem[];
  checklistTemplates: ChecklistTemplate[];
  checklists: Checklist[];
  contacts: Contact[];
  invoices: Invoice[];
  documents: DocumentLink[];
  notes: Note[];
  files: FileRow[];
}
