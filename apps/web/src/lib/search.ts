/** Case- and diacritics-insensitive form used for matching ("Łącznik" → "lacznik"). */
export const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");

/** Splits a query into normalized terms; text in double quotes is kept as one exact phrase. */
export function parseQuery(q: string): string[] {
  const terms: string[] = [];
  for (const m of norm(q).matchAll(/"([^"]*)"?|(\S+)/g)) {
    const t = (m[1] ?? m[2] ?? "").replace(/\s+/g, " ").trim();
    if (t) terms.push(t);
  }
  return terms;
}

/** True when every term occurs somewhere in the given fields. */
export function matchesAll(terms: string[], ...fields: (string | null | undefined)[]) {
  if (!terms.length) return false;
  const hay = norm(fields.filter(Boolean).join(" ")).replace(/\s+/g, " ");
  return terms.every((t) => hay.includes(t));
}

/** Splits text into plain/matched parts for highlighting, keeping the original characters. */
export function highlightParts(text: string, terms: string[]): { text: string; hit: boolean }[] {
  if (!terms.length || !text) return [{ text, hit: false }];
  const chars = [...text];
  // Normalize per character so indices in the normalized string map back to the original.
  const map: number[] = [];
  let hay = "";
  chars.forEach((c, i) => {
    const n = norm(c);
    for (let k = 0; k < n.length; k++) map.push(i);
    hay += n;
  });
  const hit = new Array<boolean>(chars.length).fill(false);
  for (const t of terms) {
    for (let from = 0, i; (i = hay.indexOf(t, from)) >= 0; from = i + 1) {
      for (let k = i; k < i + t.length; k++) hit[map[k]] = true;
    }
  }
  const parts: { text: string; hit: boolean }[] = [];
  chars.forEach((c, i) => {
    const last = parts[parts.length - 1];
    if (last && last.hit === hit[i]) last.text += c;
    else parts.push({ text: c, hit: hit[i] });
  });
  return parts;
}
