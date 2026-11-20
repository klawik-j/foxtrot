import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const users = pgTable("users", {
  id: text().primaryKey(),
  email: text().notNull().unique(),
  name: text().notNull(),
  passwordHash: text(),
  googleSub: text().unique(),
  icsToken: text().notNull().unique(),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text().primaryKey(),
  userId: text()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: ts("created_at").notNull().defaultNow(),
  expiresAt: ts("expires_at").notNull(),
});

const base = () => ({
  id: text().primaryKey(),
  ownerId: text()
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdAt: ts("created_at").notNull().defaultNow(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

const scopeRef = () =>
  text()
    .notNull()
    .references(() => scopes.id, { onDelete: "cascade" });

export const scopes = pgTable(
  "scopes",
  {
    ...base(),
    kind: text().notNull().default("site"),
    name: text().notNull(),
    color: text().notNull().default("#3b82f6"),
    status: text().notNull().default("active"),
    archivedAt: ts("archived_at"),
    deletedAt: ts("deleted_at"),
    sortOrder: integer().notNull().default(0),
    address: text(),
    accessNotes: text(),
    investor: text(),
    contractor: text(),
    clientDetails: text(),
    docsUrl: text(),
    description: text(),
    startDate: text(),
    endDate: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const taskLists = pgTable(
  "task_lists",
  {
    ...base(),
    scopeId: scopeRef(),
    name: text().notNull(),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [index().on(t.ownerId)],
);

export const visits = pgTable(
  "visits",
  {
    ...base(),
    scopeId: scopeRef(),
    title: text().notNull().default("Wizyta"),
    date: text().notNull(),
    time: text(),
    status: text().notNull().default("planned"),
    notes: text(),
    attendees: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const defects = pgTable(
  "defects",
  {
    ...base(),
    scopeId: scopeRef(),
    visitId: text().references(() => visits.id, { onDelete: "set null" }),
    title: text().notNull(),
    description: text(),
    status: text().notNull().default("to_fix"),
    dueDate: text(),
    responsible: text(),
    building: text(),
    floor: text(),
    unit: text(),
    spot: text(),
    closedAt: ts("closed_at"),
  },
  (t) => [index().on(t.ownerId)],
);

export const tasks = pgTable(
  "tasks",
  {
    ...base(),
    scopeId: scopeRef(),
    listId: text()
      .notNull()
      .references(() => taskLists.id, { onDelete: "cascade" }),
    title: text().notNull(),
    notes: text(),
    dueDate: text(),
    dueTime: text(),
    done: boolean().notNull().default(false),
    doneAt: ts("done_at"),
    showInCalendar: boolean().notNull().default(true),
    nextVisit: boolean().notNull().default(false),
    visitId: text().references(() => visits.id, { onDelete: "set null" }),
    defectId: text().references(() => defects.id, { onDelete: "set null" }),
    sortOrder: integer().notNull().default(0),
  },
  (t) => [index().on(t.ownerId)],
);

export const events = pgTable(
  "events",
  {
    ...base(),
    scopeId: scopeRef(),
    title: text().notNull(),
    date: text().notNull(),
    startTime: text(),
    endTime: text(),
    location: text(),
    notes: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const defectEvents = pgTable(
  "defect_events",
  {
    ...base(),
    scopeId: scopeRef(),
    defectId: text()
      .notNull()
      .references(() => defects.id, { onDelete: "cascade" }),
    visitId: text().references(() => visits.id, { onDelete: "set null" }),
    kind: text().notNull().default("comment"),
    fromStatus: text(),
    toStatus: text(),
    note: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const waiting = pgTable(
  "waiting_items",
  {
    ...base(),
    scopeId: scopeRef(),
    what: text().notNull(),
    fromWhom: text(),
    dueDate: text(),
    done: boolean().notNull().default(false),
    doneAt: ts("done_at"),
    taskId: text().references(() => tasks.id, { onDelete: "set null" }),
    notes: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const checklistTemplates = pgTable(
  "checklist_templates",
  {
    ...base(),
    name: text().notNull(),
    description: text(),
    items: jsonb().$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  },
  (t) => [index().on(t.ownerId)],
);

export const checklists = pgTable(
  "checklists",
  {
    ...base(),
    scopeId: scopeRef(),
    templateId: text().references(() => checklistTemplates.id, { onDelete: "set null" }),
    visitId: text().references(() => visits.id, { onDelete: "set null" }),
    name: text().notNull(),
    date: text(),
    items: jsonb()
      .$type<{ id: string; text: string; checked: boolean; note?: string | null }[]>()
      .notNull()
      .default(sql`'[]'::jsonb`),
  },
  (t) => [index().on(t.ownerId)],
);

export const contacts = pgTable(
  "contacts",
  {
    ...base(),
    scopeId: scopeRef(),
    name: text().notNull(),
    company: text(),
    role: text(),
    phone: text(),
    email: text(),
    notes: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const invoices = pgTable(
  "invoices",
  {
    ...base(),
    scopeId: scopeRef(),
    status: text().notNull().default("planned"),
    description: text(),
    amountNet: numeric({ precision: 12, scale: 2, mode: "number" }),
    vatRate: numeric({ precision: 5, scale: 2, mode: "number" }),
    amountGross: numeric({ precision: 12, scale: 2, mode: "number" }),
    plannedDate: text(),
    number: text(),
    issueDate: text(),
    paymentDue: text(),
    paidDate: text(),
    recurring: boolean().notNull().default(false),
    notes: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const documents = pgTable(
  "documents",
  {
    ...base(),
    scopeId: scopeRef(),
    name: text().notNull(),
    url: text(),
    revision: text(),
    isCurrent: boolean().notNull().default(true),
    category: text(),
    notes: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const notes = pgTable(
  "notes",
  {
    ...base(),
    scopeId: scopeRef(),
    title: text().notNull().default(""),
    body: text().notNull().default(""),
    date: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const files = pgTable(
  "files",
  {
    ...base(),
    scopeId: text().references(() => scopes.id, { onDelete: "cascade" }),
    visitId: text().references(() => visits.id, { onDelete: "set null" }),
    defectId: text().references(() => defects.id, { onDelete: "set null" }),
    invoiceId: text().references(() => invoices.id, { onDelete: "set null" }),
    parentId: text().references((): AnyPgColumn => files.id, { onDelete: "set null" }),
    role: text().notNull().default("photo"),
    name: text().notNull(),
    mime: text().notNull(),
    size: integer().notNull().default(0),
    caption: text(),
    width: integer(),
    height: integer(),
    storageKey: text().notNull(),
    previewKey: text(),
    thumbKey: text(),
  },
  (t) => [index().on(t.ownerId)],
);

export const entityTables = {
  scopes,
  taskLists,
  tasks,
  events,
  visits,
  defects,
  defectEvents,
  waiting,
  checklistTemplates,
  checklists,
  contacts,
  invoices,
  documents,
  notes,
} as const;
