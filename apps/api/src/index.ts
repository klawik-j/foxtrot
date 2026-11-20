import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import multipart from "@fastify/multipart";
import fastifyStatic from "@fastify/static";
import { ZodError } from "zod";
import { dbKind, migrate } from "./db/client.js";
import { userFromRequest } from "./lib/auth.js";
import { storageDriver } from "./lib/storage.js";
import { authRoutes } from "./routes/auth.js";
import { entityRoutes } from "./routes/entities.js";
import { fileRoutes } from "./routes/files.js";
import { icsRoutes } from "./routes/ics.js";

const PUBLIC_API = ["/api/auth/login", "/api/auth/register", "/api/auth/logout", "/api/auth/config", "/api/auth/google", "/api/calendar/", "/api/health"];

export async function buildApp() {
  const app = Fastify({ logger: { level: process.env.LOG_LEVEL || "info" }, bodyLimit: 5 * 1024 * 1024 });
  await app.register(cookie);
  await app.register(multipart, { limits: { fileSize: 60 * 1024 * 1024, files: 1 } });

  app.addHook("preHandler", async (req, reply) => {
    const url = req.url.split("?")[0];
    if (!url.startsWith("/api/") || PUBLIC_API.some((p) => url.startsWith(p))) return;
    const user = await userFromRequest(req);
    if (!user) return reply.code(401).send({ error: "Zaloguj się" });
    req.user = user;
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof ZodError) {
      return reply.code(400).send({ error: err.issues.map((i) => i.message).join(", "), issues: err.issues });
    }
    req.log.error(err);
    const status = (err as { statusCode?: number }).statusCode ?? 500;
    return reply.code(status).send({ error: status === 500 ? "Błąd serwera" : (err as Error).message });
  });

  app.get("/api/health", async () => ({ ok: true, db: dbKind, storage: storageDriver }));
  await app.register(authRoutes);
  await app.register(fileRoutes);
  await app.register(icsRoutes);
  await app.register(entityRoutes);

  // In production the API also serves the built web app (single deployable unit).
  const webDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../web/dist");
  if (existsSync(webDist)) {
    await app.register(fastifyStatic, {
      root: webDist,
      setHeaders(res, filePath) {
        res.header("Cache-Control", filePath.includes(`${path.sep}assets${path.sep}`) ? "public, max-age=31536000, immutable" : "no-cache");
      },
    });
    app.setNotFoundHandler((req, reply) => {
      if (req.url.startsWith("/api/")) return reply.code(404).send({ error: "Nie znaleziono" });
      reply.header("Cache-Control", "no-cache");
      return reply.sendFile("index.html");
    });
  }
  return app;
}

await migrate();
const app = await buildApp();
const port = Number(process.env.PORT || 3001);
await app.listen({ port, host: process.env.HOST || "0.0.0.0" });
app.log.info(`EL-VISION API on :${port} (db: ${dbKind}, storage: ${storageDriver})`);
