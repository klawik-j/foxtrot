import { randomUUID } from "node:crypto";
import { and, asc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { entitySchemas, type EntityName } from "@el/shared";
import { db } from "../db/client.js";
import * as t from "../db/schema.js";

const TIMESTAMP_KEYS = ["archivedAt", "deletedAt", "doneAt", "closedAt"] as const;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyTable = any;

const tables = t.entityTables as Record<EntityName, AnyTable>;

function toDb(values: Record<string, unknown>) {
  const out: Record<string, unknown> = { ...values };
  for (const k of TIMESTAMP_KEYS) {
    if (typeof out[k] === "string") out[k] = new Date(out[k] as string);
  }
  return out;
}

function pickPresent(parsed: Record<string, unknown>, raw: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const k of Object.keys(raw)) if (k in parsed) out[k] = parsed[k];
  return out;
}

function addMonth(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

function isEntity(name: string): name is EntityName {
  return name in tables;
}

async function ownsScope(ownerId: string, scopeId: unknown) {
  if (typeof scopeId !== "string") return true;
  const rows = await db
    .select({ id: t.scopes.id })
    .from(t.scopes)
    .where(and(eq(t.scopes.id, scopeId), eq(t.scopes.ownerId, ownerId)));
  return rows.length > 0;
}

async function findOwned(table: AnyTable, id: string, ownerId: string) {
  const rows = await db
    .select()
    .from(table)
    .where(and(eq(table.id, id), eq(table.ownerId, ownerId)));
  return rows[0] as Record<string, any> | undefined;
}

export async function entityRoutes(app: FastifyInstance) {
  app.get("/api/data", async (req) => {
    const ownerId = req.user.id;
    const entries = await Promise.all(
      (Object.keys(tables) as EntityName[]).map(async (name) => {
        const table = tables[name];
        const rows = await db.select().from(table).where(eq(table.ownerId, ownerId)).orderBy(asc(table.createdAt));
        return [name, rows as unknown[]] as const;
      }),
    );
    const files = await db
      .select({
        id: t.files.id,
        ownerId: t.files.ownerId,
        createdAt: t.files.createdAt,
        updatedAt: t.files.updatedAt,
        scopeId: t.files.scopeId,
        visitId: t.files.visitId,
        defectId: t.files.defectId,
        invoiceId: t.files.invoiceId,
        parentId: t.files.parentId,
        role: t.files.role,
        name: t.files.name,
        mime: t.files.mime,
        size: t.files.size,
        caption: t.files.caption,
        width: t.files.width,
        height: t.files.height,
      })
      .from(t.files)
      .where(eq(t.files.ownerId, ownerId))
      .orderBy(asc(t.files.createdAt));
    return { user: req.user, ...Object.fromEntries(entries), files };
  });

  app.post<{ Params: { entity: string } }>("/api/:entity", async (req, reply) => {
    const { entity } = req.params;
    if (!isEntity(entity)) return reply.code(404).send({ error: "Nieznany typ" });
    const ownerId = req.user.id;
    const parsed = entitySchemas[entity].parse(req.body) as Record<string, any>;
    if (!(await ownsScope(ownerId, parsed.scopeId))) return reply.code(403).send({ error: "Brak dostępu" });

    const id = parsed.id || randomUUID();
    const values = toDb({ ...parsed, id, ownerId });
    if (entity === "tasks" && parsed.done) values.doneAt ??= new Date();
    if (entity === "waiting" && parsed.done) values.doneAt ??= new Date();
    if (entity === "defects" && parsed.status === "closed") values.closedAt ??= new Date();
    if (entity === "scopes" && parsed.kind === "office") values.kind = "site";

    const [row] = (await db.insert(tables[entity]).values(values).returning()) as Record<string, unknown>[];

    if (entity === "scopes") {
      await db.insert(t.taskLists).values({ id: randomUUID(), ownerId, scopeId: id, name: "Zadania", sortOrder: 0 });
    }
    if (entity === "defects") {
      await db.insert(t.defectEvents).values({
        id: randomUUID(),
        ownerId,
        scopeId: parsed.scopeId,
        defectId: id,
        visitId: parsed.visitId ?? null,
        kind: "created",
        toStatus: parsed.status,
        note: null,
      });
    }
    return row;
  });

  app.patch<{ Params: { entity: string; id: string } }>("/api/:entity/:id", async (req, reply) => {
    const { entity, id } = req.params;
    if (!isEntity(entity)) return reply.code(404).send({ error: "Nieznany typ" });
    const ownerId = req.user.id;
    const table = tables[entity];
    const current = await findOwned(table, id, ownerId);
    if (!current) return reply.code(404).send({ error: "Nie znaleziono" });

    const raw = (req.body ?? {}) as Record<string, unknown>;
    const historyVisitId = typeof raw._visitId === "string" ? raw._visitId : null;
    const historyNote = typeof raw._note === "string" && raw._note.trim() ? raw._note.trim() : null;
    const parsed = entitySchemas[entity].partial().parse(raw) as Record<string, unknown>;
    const patch = toDb(pickPresent(parsed, raw));
    delete patch.id;
    // Lists and visits own child records (tasks, defects, checklists, photos) – they cannot move between scopes.
    if (entity === "taskLists" || entity === "visits") delete patch.scopeId;
    if ("scopeId" in patch && !(await ownsScope(ownerId, patch.scopeId))) return reply.code(403).send({ error: "Brak dostępu" });

    if ((entity === "tasks" || entity === "waiting") && "done" in patch) {
      patch.doneAt = patch.done ? (current.doneAt ?? new Date()) : null;
    }
    if (entity === "scopes") {
      if (current.kind === "office") {
        delete patch.status;
        delete patch.deletedAt;
        delete patch.archivedAt;
        delete patch.kind;
      }
      if (patch.status === "completed" && !("archivedAt" in patch)) patch.archivedAt = current.archivedAt ?? new Date();
      if ((patch.status === "active" || patch.status === "planned") && !("archivedAt" in patch)) patch.archivedAt = null;
    }
    if (entity === "defects" && patch.status && patch.status !== current.status) {
      patch.closedAt = patch.status === "closed" ? new Date() : null;
    }
    // Recurring invoices: leaving "planned" (issued or directly paid) schedules next month; only planned ones stay recurring.
    const spawnNextInvoice = entity === "invoices" && current.status === "planned" && !!patch.status && patch.status !== "planned" && !!current.recurring;
    if (entity === "invoices" && ((patch.status as string | undefined) ?? current.status) !== "planned") patch.recurring = false;
    patch.updatedAt = new Date();

    const [row] = await db
      .update(table)
      .set(patch)
      .where(and(eq(table.id, id), eq(table.ownerId, ownerId)))
      .returning();

    if (entity === "defects" && (patch.status && patch.status !== current.status || historyNote)) {
      await db.insert(t.defectEvents).values({
        id: randomUUID(),
        ownerId,
        scopeId: current.scopeId,
        defectId: id,
        visitId: historyVisitId,
        kind: patch.status && patch.status !== current.status ? "status" : "comment",
        fromStatus: patch.status && patch.status !== current.status ? current.status : null,
        toStatus: patch.status && patch.status !== current.status ? (patch.status as string) : null,
        note: historyNote,
      });
    }

    if (spawnNextInvoice) {
      const base = current.plannedDate || (patch.issueDate as string) || new Date().toISOString().slice(0, 10);
      await db.insert(t.invoices).values({
        id: randomUUID(),
        ownerId,
        scopeId: current.scopeId,
        status: "planned",
        description: current.description,
        amountNet: current.amountNet,
        vatRate: current.vatRate,
        amountGross: current.amountGross,
        plannedDate: addMonth(base),
        recurring: true,
        notes: null,
      });
    }
    return row;
  });

  app.delete<{ Params: { entity: string; id: string } }>("/api/:entity/:id", async (req, reply) => {
    const { entity, id } = req.params;
    if (!isEntity(entity)) return reply.code(404).send({ error: "Nieznany typ" });
    const ownerId = req.user.id;
    const table = tables[entity];
    const current = await findOwned(table, id, ownerId);
    if (!current) return reply.code(404).send({ error: "Nie znaleziono" });
    if (entity === "scopes" && current.kind === "office") return reply.code(400).send({ error: "Nie można usunąć biura" });
    if (entity === "scopes") {
      const { removeFilesOfScope } = await import("./files.js");
      await removeFilesOfScope(ownerId, id);
    }
    await db.delete(table).where(and(eq(table.id, id), eq(table.ownerId, ownerId)));
    return { ok: true };
  });
}
