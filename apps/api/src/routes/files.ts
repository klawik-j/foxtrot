import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import sharp from "sharp";
import { fileRoles, fileUpdateInput } from "@el/shared";
import { db } from "../db/client.js";
import { files, scopes } from "../db/schema.js";
import { decodeHeic, isHeic } from "../lib/heic.js";
import { storage } from "../lib/storage.js";

const publicColumns = {
  id: files.id,
  ownerId: files.ownerId,
  createdAt: files.createdAt,
  updatedAt: files.updatedAt,
  scopeId: files.scopeId,
  visitId: files.visitId,
  defectId: files.defectId,
  invoiceId: files.invoiceId,
  parentId: files.parentId,
  role: files.role,
  name: files.name,
  mime: files.mime,
  size: files.size,
  caption: files.caption,
  width: files.width,
  height: files.height,
};

// Keep image processing lean: the production instance has 512 MiB RAM.
sharp.concurrency(1);
sharp.cache(false);

const PREVIEW_SIZE = 1600;
const THUMB_SIZE = 480;

const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

async function removeStored(row: { storageKey: string; previewKey: string | null; thumbKey: string | null }) {
  for (const key of [row.storageKey, row.previewKey, row.thumbKey]) {
    if (key) await storage.remove(key).catch(() => undefined);
  }
}

export async function removeFilesOfScope(ownerId: string, scopeId: string) {
  const rows = await db
    .select()
    .from(files)
    .where(and(eq(files.ownerId, ownerId), eq(files.scopeId, scopeId)));
  for (const row of rows) await removeStored(row);
}

export async function fileRoutes(app: FastifyInstance) {
  app.post("/api/files", async (req, reply) => {
    const ownerId = req.user.id;
    const part = await req.file();
    if (!part) return reply.code(400).send({ error: "Brak pliku" });
    const buffer = await part.toBuffer();
    const fields: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(part.fields)) {
      const field = Array.isArray(v) ? v[0] : v;
      if (field && "value" in field) fields[k] = field.value;
    }

    const scopeId = str(fields.scopeId);
    if (scopeId) {
      const owned = await db.select({ id: scopes.id }).from(scopes).where(and(eq(scopes.id, scopeId), eq(scopes.ownerId, ownerId)));
      if (!owned.length) return reply.code(403).send({ error: "Brak dostępu" });
    }
    const roleRaw = str(fields.role) ?? "photo";
    const role = (fileRoles as readonly string[]).includes(roleRaw) ? roleRaw : "attachment";

    const id = randomUUID();
    const prefix = `${ownerId}/${id}`;
    let mime = part.mimetype || "application/octet-stream";
    const name = part.filename || "plik";
    const storageKey = `${prefix}/original`;
    let previewKey: string | null = null;
    let thumbKey: string | null = null;
    let width: number | null = null;
    let height: number | null = null;

    const heic = isHeic(buffer);
    const isImage = heic || mime.startsWith("image/") || /\.(heic|heif)$/i.test(name);
    if (isImage) {
      try {
        // sharp cannot decode HEVC, so iPhone photos are decoded separately and arrive here already upright and preview-sized.
        const decoded = heic ? await decodeHeic(buffer, PREVIEW_SIZE) : null;
        const img = sharp(decoded?.image ?? buffer, { failOn: "none" }).rotate();
        const meta = await img.metadata();
        const preview = await img.clone().resize({ width: PREVIEW_SIZE, height: PREVIEW_SIZE, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer({ resolveWithObject: true });
        const thumb = await img.clone().resize({ width: THUMB_SIZE, height: THUMB_SIZE, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 72 }).toBuffer();
        width = decoded?.width ?? meta.autoOrient?.width ?? meta.width ?? preview.info.width;
        height = decoded?.height ?? meta.autoOrient?.height ?? meta.height ?? preview.info.height;
        previewKey = `${prefix}/preview.jpg`;
        thumbKey = `${prefix}/thumb.jpg`;
        await storage.put(previewKey, preview.data, "image/jpeg");
        await storage.put(thumbKey, thumb, "image/jpeg");
        if (!mime.startsWith("image/")) mime = "image/heic";
      } catch (err) {
        req.log.warn({ err }, "image processing failed, storing as attachment");
      }
    }
    await storage.put(storageKey, buffer, mime);

    const [row] = await db
      .insert(files)
      .values({
        id,
        ownerId,
        scopeId,
        visitId: str(fields.visitId),
        defectId: str(fields.defectId),
        invoiceId: str(fields.invoiceId),
        parentId: str(fields.parentId),
        role,
        name,
        mime,
        size: buffer.length,
        caption: str(fields.caption),
        width,
        height,
        storageKey,
        previewKey,
        thumbKey,
      })
      .returning(publicColumns);
    return row;
  });

  app.get<{ Params: { id: string; variant: string } }>("/api/files/:id/:variant", async (req, reply) => {
    const [row] = await db
      .select()
      .from(files)
      .where(and(eq(files.id, req.params.id), eq(files.ownerId, req.user.id)));
    if (!row) return reply.code(404).send({ error: "Nie znaleziono" });
    const variant = req.params.variant;
    const key = variant === "thumb" ? row.thumbKey : variant === "preview" ? row.previewKey : null;
    const body = await storage.get(key ?? row.storageKey);
    const type = key ? "image/jpeg" : row.mime;
    reply.header("Content-Type", type);
    reply.header("Cache-Control", "private, max-age=31536000, immutable");
    if (variant === "download") {
      reply.header("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(row.name)}`);
    } else if (!key) {
      reply.header("Content-Disposition", `inline; filename*=UTF-8''${encodeURIComponent(row.name)}`);
    }
    return reply.send(body);
  });

  app.patch<{ Params: { id: string } }>("/api/files/:id", async (req, reply) => {
    const raw = (req.body ?? {}) as Record<string, unknown>;
    const parsed = fileUpdateInput.parse(raw) as Record<string, unknown>;
    const patch: Record<string, unknown> = {};
    for (const k of Object.keys(raw)) if (k in parsed) patch[k] = parsed[k];
    patch.updatedAt = new Date();
    const [row] = await db
      .update(files)
      .set(patch)
      .where(and(eq(files.id, req.params.id), eq(files.ownerId, req.user.id)))
      .returning(publicColumns);
    if (!row) return reply.code(404).send({ error: "Nie znaleziono" });
    return row;
  });

  app.delete<{ Params: { id: string } }>("/api/files/:id", async (req, reply) => {
    const [row] = await db
      .select()
      .from(files)
      .where(and(eq(files.id, req.params.id), eq(files.ownerId, req.user.id)));
    if (!row) return reply.code(404).send({ error: "Nie znaleziono" });
    await db.delete(files).where(eq(files.id, row.id));
    await removeStored(row);
    return { ok: true };
  });
}
