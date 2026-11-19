import { z } from "zod";

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Oczekiwano daty RRRR-MM-DD");
const timeStr = z.string().regex(/^\d{2}:\d{2}$/, "Oczekiwano godziny GG:MM");
const optText = z.string().nullable().optional();
const optDate = dateStr.nullable().optional();
const optTime = timeStr.nullable().optional();
const optId = z.string().min(1).nullable().optional();
const timestamp = z.string().nullable().optional();

export const scopeKinds = ["office", "site"] as const;
export const scopeStatuses = ["planned", "active", "completed"] as const;
export const visitStatuses = ["planned", "done", "cancelled"] as const;
export const defectStatuses = ["to_fix", "to_check", "closed"] as const;
export const defectEventKinds = ["created", "status", "comment", "photo"] as const;
export const invoiceStatuses = ["planned", "issued", "paid"] as const;
export const fileRoles = ["photo", "before", "after", "invoice", "attachment", "annotated"] as const;

export const scopeInput = z.object({
  id: z.string().optional(),
  kind: z.enum(scopeKinds).default("site"),
  name: z.string().trim().min(1, "Podaj nazwę"),
  color: z.string().default("#3b82f6"),
  status: z.enum(scopeStatuses).default("active"),
  archivedAt: timestamp,
  deletedAt: timestamp,
  sortOrder: z.number().int().default(0),
  address: optText,
  accessNotes: optText,
  investor: optText,
  contractor: optText,
  clientDetails: optText,
  docsUrl: optText,
  description: optText,
  startDate: optDate,
  endDate: optDate,
});

export const taskListInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  name: z.string().trim().min(1, "Podaj nazwę listy"),
  sortOrder: z.number().int().default(0),
});

export const taskInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  listId: z.string().min(1),
  title: z.string().trim().min(1, "Podaj treść zadania"),
  notes: optText,
  dueDate: optDate,
  dueTime: optTime,
  done: z.boolean().default(false),
  doneAt: timestamp,
  showInCalendar: z.boolean().default(true),
  nextVisit: z.boolean().default(false),
  visitId: optId,
  defectId: optId,
  sortOrder: z.number().int().default(0),
});

export const eventInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  title: z.string().trim().min(1, "Podaj tytuł"),
  date: dateStr,
  startTime: optTime,
  endTime: optTime,
  location: optText,
  notes: optText,
});

export const visitInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  title: z.string().trim().default("Wizyta"),
  date: dateStr,
  time: optTime,
  status: z.enum(visitStatuses).default("planned"),
  notes: optText,
  attendees: optText,
});

export const defectInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  visitId: optId,
  title: z.string().trim().min(1, "Opisz usterkę"),
  description: optText,
  status: z.enum(defectStatuses).default("to_fix"),
  dueDate: optDate,
  responsible: optText,
  building: optText,
  floor: optText,
  unit: optText,
  spot: optText,
  closedAt: timestamp,
});

export const defectEventInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  defectId: z.string().min(1),
  visitId: optId,
  kind: z.enum(defectEventKinds).default("comment"),
  fromStatus: z.enum(defectStatuses).nullable().optional(),
  toStatus: z.enum(defectStatuses).nullable().optional(),
  note: optText,
});

export const fileUpdateInput = z.object({
  caption: optText,
  role: z.enum(fileRoles).optional(),
  visitId: optId,
  defectId: optId,
  invoiceId: optId,
  scopeId: optId,
});

export const waitingInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  what: z.string().trim().min(1, "Na co czekasz?"),
  fromWhom: optText,
  dueDate: optDate,
  done: z.boolean().default(false),
  doneAt: timestamp,
  taskId: optId,
  notes: optText,
});

export const checklistTemplateInput = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(1, "Podaj nazwę szablonu"),
  description: optText,
  items: z.array(z.string()).default([]),
});

export const checklistItem = z.object({
  id: z.string(),
  text: z.string(),
  checked: z.boolean().default(false),
  note: optText,
});

export const checklistInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  templateId: optId,
  visitId: optId,
  name: z.string().trim().min(1, "Podaj nazwę"),
  date: optDate,
  items: z.array(checklistItem).default([]),
});

export const contactInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  name: z.string().trim().min(1, "Podaj imię i nazwisko"),
  company: optText,
  role: optText,
  phone: optText,
  email: optText,
  notes: optText,
});

export const invoiceInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  status: z.enum(invoiceStatuses).default("planned"),
  description: optText,
  amountNet: z.number().nullable().optional(),
  vatRate: z.number().nullable().optional(),
  amountGross: z.number().nullable().optional(),
  plannedDate: optDate,
  number: optText,
  issueDate: optDate,
  paymentDue: optDate,
  paidDate: optDate,
  recurring: z.boolean().default(false),
  notes: optText,
});

export const documentInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  name: z.string().trim().min(1, "Podaj nazwę dokumentu"),
  url: optText,
  revision: optText,
  isCurrent: z.boolean().default(true),
  category: optText,
  notes: optText,
});

export const noteInput = z.object({
  id: z.string().optional(),
  scopeId: z.string().min(1),
  title: z.string().trim().default(""),
  body: z.string().default(""),
  date: optDate,
});

export const entitySchemas = {
  scopes: scopeInput,
  taskLists: taskListInput,
  tasks: taskInput,
  events: eventInput,
  visits: visitInput,
  defects: defectInput,
  defectEvents: defectEventInput,
  waiting: waitingInput,
  checklistTemplates: checklistTemplateInput,
  checklists: checklistInput,
  contacts: contactInput,
  invoices: invoiceInput,
  documents: documentInput,
  notes: noteInput,
} as const;

export type EntityName = keyof typeof entitySchemas;
export const entityNames = Object.keys(entitySchemas) as EntityName[];
