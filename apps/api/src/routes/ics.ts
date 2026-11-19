import { and, eq, isNull } from "drizzle-orm";
import type { FastifyInstance } from "fastify";
import { db } from "../db/client.js";
import { events, scopes, tasks, users, visits } from "../db/schema.js";

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const d = (date: string) => date.replace(/-/g, "");
const dt = (date: string, time: string) => `${d(date)}T${time.replace(":", "")}00`;

function nextDay(date: string) {
  const x = new Date(`${date}T00:00:00Z`);
  x.setUTCDate(x.getUTCDate() + 1);
  return x.toISOString().slice(0, 10);
}

function addHour(time: string) {
  const [h, m] = time.split(":").map(Number);
  return `${String(Math.min(h + 1, 23)).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function vevent(uid: string, title: string, date: string, start?: string | null, end?: string | null, description?: string | null, location?: string | null) {
  const lines = ["BEGIN:VEVENT", `UID:${uid}@el-vision`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`];
  if (start) {
    lines.push(`DTSTART;TZID=Europe/Warsaw:${dt(date, start)}`, `DTEND;TZID=Europe/Warsaw:${dt(date, end || addHour(start))}`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${d(date)}`, `DTEND;VALUE=DATE:${d(nextDay(date))}`);
  }
  lines.push(`SUMMARY:${esc(title)}`);
  if (description) lines.push(`DESCRIPTION:${esc(description)}`);
  if (location) lines.push(`LOCATION:${esc(location)}`);
  lines.push("END:VEVENT");
  return lines.join("\r\n");
}

export async function icsRoutes(app: FastifyInstance) {
  app.get<{ Params: { token: string } }>("/api/calendar/:token", async (req, reply) => {
    const tokenValue = req.params.token.replace(/\.ics$/, "");
    const [user] = await db.select().from(users).where(eq(users.icsToken, tokenValue));
    if (!user) return reply.code(404).send("Not found");
    const scopeRows = await db
      .select()
      .from(scopes)
      .where(and(eq(scopes.ownerId, user.id), isNull(scopes.deletedAt)));
    const live = new Map(scopeRows.filter((s) => s.kind === "office" || s.status !== "completed").map((s) => [s.id, s]));
    const label = (scopeId: string) => live.get(scopeId)?.name ?? "";

    const out: string[] = [];
    for (const e of await db.select().from(events).where(eq(events.ownerId, user.id))) {
      if (!live.has(e.scopeId)) continue;
      out.push(vevent(e.id, `[${label(e.scopeId)}] ${e.title}`, e.date, e.startTime, e.endTime, e.notes, e.location));
    }
    for (const v of await db.select().from(visits).where(eq(visits.ownerId, user.id))) {
      if (!live.has(v.scopeId) || v.status === "cancelled") continue;
      out.push(vevent(v.id, `[${label(v.scopeId)}] Wizyta: ${v.title}`, v.date, v.time, null, v.notes, live.get(v.scopeId)?.address));
    }
    for (const t of await db.select().from(tasks).where(eq(tasks.ownerId, user.id))) {
      if (!live.has(t.scopeId) || t.done || !t.dueDate || !t.showInCalendar) continue;
      out.push(vevent(t.id, `[${label(t.scopeId)}] Termin: ${t.title}`, t.dueDate, t.dueTime, null, t.notes, null));
    }
    const body = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//EL-VISION//PL", "CALSCALE:GREGORIAN", "X-WR-CALNAME:EL-VISION", "X-WR-TIMEZONE:Europe/Warsaw", ...out, "END:VCALENDAR"].join("\r\n");
    reply.header("Content-Type", "text/calendar; charset=utf-8");
    return reply.send(body);
  });
}
