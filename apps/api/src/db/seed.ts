import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, migrate } from "./client.js";
import * as t from "./schema.js";
import { createUser } from "../lib/users.js";

const EMAIL = process.env.SEED_EMAIL || "demo@example.com";
const PASSWORD = process.env.SEED_PASSWORD || "demo1234";

const day = (offset: number) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

await migrate();
const existing = await db.select().from(t.users).where(eq(t.users.email, EMAIL));
if (existing.length) {
  if (!process.argv.includes("--reset")) {
    console.log(`User ${EMAIL} already exists – nothing to do (use --reset to recreate).`);
    process.exit(0);
  }
  await db.delete(t.users).where(eq(t.users.email, EMAIL));
}

const { id: ownerId, officeId } = await createUser(EMAIL, "Demo", PASSWORD);
const id = () => randomUUID();
const officeLists = await db.select().from(t.taskLists).where(eq(t.taskLists.scopeId, officeId));
const [current, urgent] = officeLists.sort((a, b) => a.sortOrder - b.sortOrder);

const site = async (name: string, color: string, status: string, extra: Partial<typeof t.scopes.$inferInsert> = {}) => {
  const scopeId = id();
  const listId = id();
  await db.insert(t.scopes).values({ id: scopeId, ownerId, kind: "site", name, color, status, ...extra });
  await db.insert(t.taskLists).values({ id: listId, ownerId, scopeId, name: "Zadania", sortOrder: 0 });
  return { scopeId, listId };
};

const siteA = await site("Budowa A – Osiedle mieszkaniowe", "#22c55e", "active", {
  address: "ul. Przykładowa 1, 00-001 Miasto",
  accessNotes: "Parking przy bramie nr 2. Wejście przez kontener kierownika budowy. Kask i kamizelka obowiązkowo.",
  investor: "Inwestor Demo sp. z o.o.",
  contractor: "Wykonawca A sp. z o.o.",
  clientDetails: "Inwestor Demo sp. z o.o.\nul. Testowa 10, 00-002 Miasto\nNIP 000-000-00-00",
  docsUrl: "https://example.com/",
  description: "Nadzór inwestorski branży elektrycznej – 3 budynki mieszkalne, garaż podziemny.",
  startDate: day(-60),
});
const siteB = await site("Budowa B – Biurowiec", "#f97316", "active", {
  address: "ul. Przykładowa 2, 00-001 Miasto",
  accessNotes: "Wejście umawiać z ochroną obiektu.",
  investor: "Inwestor B sp. z o.o.",
  contractor: "Wykonawca B sp. z o.o.",
  startDate: day(-20),
});
await site("Budowa C – Hala magazynowa", "#a855f7", "planned", { address: "ul. Przykładowa 3, 00-001 Miasto", startDate: day(30) });

const lastVisit = id();
const nextVisit = id();
await db.insert(t.visits).values([
  { id: lastVisit, ownerId, scopeId: siteA.scopeId, title: "Odbiór tras kablowych – budynek B", date: day(-7), time: "09:00", status: "done", notes: "Sprawdzono trasy kablowe na piętrach 1–3 budynku B. Ustalono z kierownikiem poprawki w lokalach 14 i 21.", attendees: "Kierownik robót, brygadzista wykonawcy" },
  { id: nextVisit, ownerId, scopeId: siteA.scopeId, title: "Kontrola poprawek + rozdzielnice", date: day(2), time: "10:00", status: "planned" },
  { id: id(), ownerId, scopeId: siteB.scopeId, title: "Wizyta startowa", date: day(5), time: "12:00", status: "planned" },
]);

const d1 = id();
const d2 = id();
await db.insert(t.defects).values([
  { id: d1, ownerId, scopeId: siteA.scopeId, visitId: lastVisit, title: "Brak oznaczeń obwodów w rozdzielnicy RL-14", status: "to_fix", responsible: "Wykonawca A – kierownik robót", dueDate: day(1), building: "B", floor: "2", unit: "14 – kuchnia", spot: "Rozdzielnica przy wejściu" },
  { id: d2, ownerId, scopeId: siteA.scopeId, visitId: lastVisit, title: "Gniazdo przy blacie za blisko zlewu", status: "to_check", responsible: "Wykonawca A", dueDate: day(-1), building: "B", floor: "3", unit: "21 – kuchnia", spot: "Ściana przy oknie, gniazdo po lewej" },
]);
await db.insert(t.defectEvents).values([
  { id: id(), ownerId, scopeId: siteA.scopeId, defectId: d1, visitId: lastVisit, kind: "created", toStatus: "to_fix" },
  { id: id(), ownerId, scopeId: siteA.scopeId, defectId: d2, visitId: lastVisit, kind: "created", toStatus: "to_fix" },
  { id: id(), ownerId, scopeId: siteA.scopeId, defectId: d2, kind: "status", fromStatus: "to_fix", toStatus: "to_check", note: "Wykonawca zgłosił telefonicznie przeniesienie gniazda." },
]);

await db.insert(t.tasks).values([
  { id: id(), ownerId, scopeId: officeId, listId: current.id, title: "Projekt instalacji – dom jednorodzinny, rzuty", dueDate: day(3) },
  { id: id(), ownerId, scopeId: officeId, listId: current.id, title: "Zestawienie materiałów do oferty", dueDate: day(8) },
  { id: id(), ownerId, scopeId: officeId, listId: urgent.id, title: "Oddać poprawki do Projektu X", dueDate: day(0), dueTime: "15:00" },
  { id: id(), ownerId, scopeId: officeId, listId: urgent.id, title: "Odpowiedzieć architektowi ws. tras", dueDate: day(-2) },
  { id: id(), ownerId, scopeId: siteA.scopeId, listId: siteA.listId, title: "Sprawdzić protokoły pomiarów izolacji", dueDate: day(1), nextVisit: true },
  { id: id(), ownerId, scopeId: siteA.scopeId, listId: siteA.listId, title: "Zabrać miernik RCD", nextVisit: true },
  { id: id(), ownerId, scopeId: siteB.scopeId, listId: siteB.listId, title: "Przejrzeć projekt wykonawczy rev. C", dueDate: day(4) },
]);

await db.insert(t.events).values([
  { id: id(), ownerId, scopeId: officeId, title: "Spotkanie z architektem", date: day(1), startTime: "13:00", endTime: "14:00", location: "Biuro EL-VISION" },
  { id: id(), ownerId, scopeId: siteB.scopeId, title: "Rada budowy", date: day(5), startTime: "09:00", endTime: "10:30", location: "Kontener KB" },
]);

await db.insert(t.waiting).values([
  { id: id(), ownerId, scopeId: siteA.scopeId, what: "Protokoły pomiarów budynek B", fromWhom: "Wykonawca A", dueDate: day(2) },
  { id: id(), ownerId, scopeId: officeId, what: "Podkłady architektoniczne – Projekt X", fromWhom: "Biuro architektoniczne (demo)", dueDate: day(-1) },
]);

const templateId = id();
const templateItems = ["Oznaczenia obwodów w rozdzielnicy", "Ciągłość przewodów ochronnych", "Test wyłączników RCD", "Trasy kablowe – mocowania", "Dokumentacja powykonawcza"];
await db.insert(t.checklistTemplates).values({ id: templateId, ownerId, name: "Odbiór rozdzielnicy", items: templateItems });
await db.insert(t.checklists).values({
  id: id(),
  ownerId,
  scopeId: siteA.scopeId,
  templateId,
  visitId: lastVisit,
  name: "Odbiór rozdzielnicy – RL-14",
  date: day(-7),
  items: templateItems.map((text, i) => ({ id: id(), text, checked: i < 2 })),
});

await db.insert(t.contacts).values([
  { id: id(), ownerId, scopeId: siteA.scopeId, name: "Jan Przykładowy", company: "Wykonawca A sp. z o.o.", role: "Kierownik robót elektrycznych", phone: "+48 000 000 001", email: "kierownik@example.com" },
  { id: id(), ownerId, scopeId: siteA.scopeId, name: "Anna Testowa", company: "Inwestor Demo sp. z o.o.", role: "Inwestor – koordynator", phone: "+48 000 000 002" },
  { id: id(), ownerId, scopeId: siteB.scopeId, name: "Piotr Demo", company: "Wykonawca B sp. z o.o.", role: "Kierownik budowy", phone: "+48 000 000 003" },
]);

await db.insert(t.invoices).values([
  { id: id(), ownerId, scopeId: siteA.scopeId, status: "paid", description: "Nadzór – wrzesień", amountNet: 4000, vatRate: 23, amountGross: 4920, number: "FV/09/2026", issueDate: day(-55), paymentDue: day(-41), paidDate: day(-43) },
  { id: id(), ownerId, scopeId: siteA.scopeId, status: "issued", description: "Nadzór – październik", amountNet: 4000, vatRate: 23, amountGross: 4920, number: "FV/10/2026", issueDate: day(-25), paymentDue: day(-11) },
  { id: id(), ownerId, scopeId: siteA.scopeId, status: "planned", description: "Nadzór – listopad", amountNet: 4000, vatRate: 23, amountGross: 4920, plannedDate: day(1), recurring: true },
]);

await db.insert(t.documents).values([
  { id: id(), ownerId, scopeId: siteA.scopeId, name: "Projekt wykonawczy – instalacje elektryczne", url: "https://example.com/", revision: "B", isCurrent: false, category: "Projekt" },
  { id: id(), ownerId, scopeId: siteA.scopeId, name: "Projekt wykonawczy – instalacje elektryczne", url: "https://example.com/", revision: "C", isCurrent: true, category: "Projekt" },
  { id: id(), ownerId, scopeId: siteA.scopeId, name: "Schemat rozdzielnicy RG", url: "https://example.com/", revision: "1", isCurrent: true, category: "Schemat" },
]);

await db.insert(t.notes).values([
  { id: id(), ownerId, scopeId: officeId, title: "Pomysły na ofertę", body: "Dodać pakiet: projekt + nadzór z rabatem.", date: day(-3) },
]);

console.log(`Seeded demo data. Login: ${EMAIL} / ${PASSWORD}`);
process.exit(0);
