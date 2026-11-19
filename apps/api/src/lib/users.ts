import { randomUUID } from "node:crypto";
import { db } from "../db/client.js";
import { scopes, taskLists, users } from "../db/schema.js";
import { hashPassword, token } from "./auth.js";

export async function createUser(email: string, name: string, password: string) {
  const id = randomUUID();
  await db.insert(users).values({
    id,
    email: email.trim().toLowerCase(),
    name: name.trim() || email,
    passwordHash: hashPassword(password),
    icsToken: token(18),
  });
  const officeId = randomUUID();
  await db.insert(scopes).values({ id: officeId, ownerId: id, kind: "office", name: "Biuro", color: "#3b82f6", status: "active" });
  await db.insert(taskLists).values([
    { id: randomUUID(), ownerId: id, scopeId: officeId, name: "Bieżące", sortOrder: 0 },
    { id: randomUUID(), ownerId: id, scopeId: officeId, name: "Pilne", sortOrder: 1 },
  ]);
  return { id, officeId };
}
