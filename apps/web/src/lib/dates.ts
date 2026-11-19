import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { pl } from "date-fns/locale";

export const toISODate = (d: Date) => format(d, "yyyy-MM-dd");
export const today = () => toISODate(new Date());
export const addDaysISO = (date: string, days: number) => {
  const d = parseISO(date);
  d.setDate(d.getDate() + days);
  return toISODate(d);
};

export const fmtDate = (date?: string | null) => (date ? format(parseISO(date), "dd.MM.yyyy") : "");
export const fmtDateLong = (date?: string | null) => (date ? format(parseISO(date), "EEEE, d MMMM yyyy", { locale: pl }) : "");
export const fmtDayShort = (date?: string | null) => (date ? format(parseISO(date), "EEE d MMM", { locale: pl }) : "");
export const fmtDateTime = (iso?: string | null) => (iso ? format(new Date(iso), "dd.MM.yyyy HH:mm") : "");
export const daysUntil = (date: string) => differenceInCalendarDays(parseISO(date), parseISO(today()));

function plDays(n: number) {
  return n === 1 ? "1 dzień" : `${n} dni`;
}

export type DueTone = "none" | "neutral" | "warn" | "danger" | "done";

/** Deadline badge rules agreed with the client: orange 2 days before / tomorrow / today, red when overdue. */
export function dueInfo(dueDate?: string | null, done?: boolean | null): { label: string; tone: DueTone } {
  if (!dueDate) return { label: "Bez terminu", tone: "none" };
  if (done) return { label: `Do ${fmtDate(dueDate)}`, tone: "done" };
  const n = daysUntil(dueDate);
  if (n < 0) return { label: `Po terminie — ${plDays(-n)}`, tone: "danger" };
  if (n === 0) return { label: "Dzisiaj", tone: "warn" };
  if (n === 1) return { label: "Jutro", tone: "warn" };
  if (n === 2) return { label: "Za 2 dni", tone: "warn" };
  return { label: `Do ${fmtDate(dueDate)}`, tone: "neutral" };
}

export const money = (n?: number | null) =>
  n == null ? "—" : new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(n);

/** Polish plural: plural(5, "budowa", "budowy", "budów") -> "5 budów" */
export function plural(n: number, one: string, few: string, many: string) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  const word = n === 1 ? one : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? few : many;
  return `${n} ${word}`;
}
