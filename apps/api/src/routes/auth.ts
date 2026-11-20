import { eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { db } from "../db/client.js";
import { sessions, users } from "../db/schema.js";
import { createSession, SESSION_COOKIE, token, verifyPassword } from "../lib/auth.js";
import { findOrCreateGoogleUser, googleClientId, verifyGoogleCredential } from "../lib/google.js";
import { createUser } from "../lib/users.js";

const credentials = z.object({
  email: z.string().trim().email("Nieprawidłowy e-mail"),
  password: z.string().min(4, "Hasło musi mieć co najmniej 4 znaki"),
  name: z.string().optional(),
});

export async function authRoutes(app: FastifyInstance) {
  app.post("/api/auth/register", async (req, reply) => {
    const body = credentials.parse(req.body);
    const email = body.email.toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
    if (existing.length) return reply.code(409).send({ error: "Konto z tym adresem już istnieje" });
    const { id } = await createUser(email, body.name || email.split("@")[0], body.password);
    await createSession(reply, id);
    return { ok: true };
  });

  app.post("/api/auth/login", async (req, reply) => {
    const body = credentials.parse(req.body);
    const [user] = await db.select().from(users).where(eq(users.email, body.email.toLowerCase()));
    if (!user || !verifyPassword(body.password, user.passwordHash)) {
      return reply.code(401).send({ error: "Nieprawidłowy e-mail lub hasło" });
    }
    await createSession(reply, user.id);
    return { ok: true };
  });

  app.get("/api/auth/config", async () => ({ googleClientId: googleClientId() }));

  app.post("/api/auth/google", async (req, reply) => {
    const { credential } = z.object({ credential: z.string().min(1).max(8192) }).parse(req.body);
    const userId = await findOrCreateGoogleUser(await verifyGoogleCredential(credential));
    await createSession(reply, userId);
    return { ok: true };
  });

  app.post("/api/auth/logout", async (req, reply) => {
    const sid = req.cookies[SESSION_COOKIE];
    if (sid) await db.delete(sessions).where(eq(sessions.id, sid));
    reply.clearCookie(SESSION_COOKIE, { path: "/" });
    return { ok: true };
  });

  app.get("/api/auth/me", async (req) => ({ user: req.user }));

  app.patch("/api/auth/me", async (req) => {
    const body = z.object({ name: z.string().trim().min(1).optional(), regenerateIcs: z.boolean().optional() }).parse(req.body);
    const patch: Partial<typeof users.$inferInsert> = {};
    if (body.name) patch.name = body.name;
    if (body.regenerateIcs) patch.icsToken = token(18);
    if (Object.keys(patch).length) await db.update(users).set(patch).where(eq(users.id, req.user.id));
    return { ok: true };
  });
}
