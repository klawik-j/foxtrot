const compact = (date: string, time?: string | null) => (time ? `${date.replace(/-/g, "")}T${time.replace(":", "")}00` : date.replace(/-/g, ""));

function plusOne(date: string, time?: string | null) {
  if (time) {
    const [h, m] = time.split(":").map(Number);
    return compact(date, `${String(Math.min(h + 1, 23)).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
  }
  const d = new Date(`${date}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return compact(d.toISOString().slice(0, 10));
}

/** "Add to Google Calendar" link – works without any OAuth setup. */
export function googleCalendarUrl(o: { title: string; date: string; start?: string | null; end?: string | null; details?: string | null; location?: string | null }) {
  const dates = `${compact(o.date, o.start)}/${o.start ? (o.end ? compact(o.date, o.end) : plusOne(o.date, o.start)) : plusOne(o.date)}`;
  const p = new URLSearchParams({ action: "TEMPLATE", text: o.title, dates, ctz: "Europe/Warsaw" });
  if (o.details) p.set("details", o.details);
  if (o.location) p.set("location", o.location);
  return `https://calendar.google.com/calendar/render?${p}`;
}
