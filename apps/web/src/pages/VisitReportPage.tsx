import { ArrowLeft, Printer, Zap } from "lucide-react";
import { Link, Navigate, useParams } from "react-router";
import { defectStatusLabel, visitStatusLabel } from "@el/shared";
import { fileUrl } from "../lib/api";
import { useData } from "../lib/data";
import { fmtDate, fmtDateLong } from "../lib/dates";
import { carriedDefects, defectLocation, defectsOfVisit, scopeById } from "../lib/model";

export function VisitReportPage() {
  const { visitId } = useParams();
  const d = useData();
  const visit = d.visits.find((v) => v.id === visitId);
  if (!visit) return <Navigate to="/" replace />;
  const scope = scopeById(d, visit.scopeId)!;
  const photos = d.files.filter((f) => f.visitId === visit.id && !f.defectId && f.mime.startsWith("image/"));
  const defects = [...defectsOfVisit(d, visit.id), ...carriedDefects(d, visit)];
  const checklists = d.checklists.filter((c) => c.visitId === visit.id);
  const statusAtVisit = (defectId: string, fallback: keyof typeof defectStatusLabel) => {
    const ev = d.defectEvents.filter((e) => e.defectId === defectId && e.visitId === visit.id && e.toStatus).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    return (ev?.toStatus ?? fallback) as keyof typeof defectStatusLabel;
  };
  const notesAtVisit = (defectId: string) => d.defectEvents.filter((e) => e.defectId === defectId && e.visitId === visit.id && e.note).map((e) => e.note);

  return (
    <div className="min-h-dvh bg-neutral-200 print:bg-white">
      <div className="no-print sticky top-0 z-10 flex items-center gap-2 bg-bg/95 px-4 py-3 text-fg backdrop-blur">
        <Link to={`/s/${scope.id}/wizyty/${visit.id}`} className="inline-flex items-center gap-1 text-sm text-muted hover:text-fg">
          <ArrowLeft size={16} /> Wróć do wizyty
        </Link>
        <span className="ml-auto hidden text-xs text-muted sm:block">Na iPhonie/iPadzie: Udostępnij → Drukuj → zapisz jako PDF</span>
        <button onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-accent px-4 text-sm font-semibold text-black">
          <Printer size={16} /> Drukuj / zapisz PDF
        </button>
      </div>

      <article className="mx-auto my-6 max-w-[210mm] bg-white p-8 text-[13px] leading-relaxed text-neutral-900 shadow-xl print:my-0 print:max-w-none print:p-0 print:shadow-none">
        <header className="flex items-start justify-between border-b-2 border-neutral-900 pb-3">
          <div className="flex items-center gap-2">
            <Zap size={26} className="text-yellow-500" fill="currentColor" />
            <div>
              <div className="text-xl font-extrabold tracking-tight">EL-VISION</div>
              <div className="text-[11px] text-neutral-500">Nadzór instalacji elektrycznych</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-lg font-bold">Raport z wizyty</div>
            <div className="capitalize text-neutral-600">{fmtDateLong(visit.date)}{visit.time ? `, ${visit.time}` : ""}</div>
          </div>
        </header>

        <section className="mt-4 grid grid-cols-2 gap-x-6 gap-y-1">
          <Row label="Budowa" value={scope.name} />
          <Row label="Adres" value={scope.address} />
          <Row label="Inwestor" value={scope.investor} />
          <Row label="Wykonawca" value={scope.contractor} />
          <Row label="Temat wizyty" value={visit.title} />
          <Row label="Status" value={visitStatusLabel[visit.status]} />
          <Row label="Obecni" value={visit.attendees} />
          <Row label="Sporządził" value={`${d.user.name} – inspektor nadzoru`} />
        </section>

        <H>Ustalenia</H>
        <p className="whitespace-pre-wrap">{visit.notes || "—"}</p>

        <H>Usterki i poprawki ({defects.length})</H>
        {defects.length === 0 ? (
          <p>Nie stwierdzono usterek.</p>
        ) : (
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-neutral-100 text-left">
                <th className="border border-neutral-300 px-2 py-1">Nr</th>
                <th className="border border-neutral-300 px-2 py-1">Opis</th>
                <th className="border border-neutral-300 px-2 py-1">Lokalizacja</th>
                <th className="border border-neutral-300 px-2 py-1">Status</th>
                <th className="border border-neutral-300 px-2 py-1">Termin</th>
                <th className="border border-neutral-300 px-2 py-1">Odpowiedzialny</th>
              </tr>
            </thead>
            <tbody>
              {defects.map((x, i) => {
                const notes = notesAtVisit(x.id);
                const origin = d.visits.find((v) => v.id === x.visitId);
                return (
                  <tr key={x.id} className="break-inside-avoid align-top">
                    <td className="border border-neutral-300 px-2 py-1">{i + 1}</td>
                    <td className="border border-neutral-300 px-2 py-1">
                      <div className="font-semibold">{x.title}</div>
                      {x.description && <div>{x.description}</div>}
                      {notes.map((n, k) => (
                        <div key={k} className="italic text-neutral-600">
                          Ustalenie: {n}
                        </div>
                      ))}
                      {origin && origin.id !== visit.id && <div className="text-[11px] text-neutral-500">zgłoszona {fmtDate(origin.date)}</div>}
                    </td>
                    <td className="border border-neutral-300 px-2 py-1">{defectLocation(x) || "—"}</td>
                    <td className="border border-neutral-300 px-2 py-1 font-semibold">{defectStatusLabel[statusAtVisit(x.id, x.status)]}</td>
                    <td className="border border-neutral-300 px-2 py-1">{fmtDate(x.dueDate) || "—"}</td>
                    <td className="border border-neutral-300 px-2 py-1">{x.responsible || "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {defects.some((x) => d.files.some((f) => f.defectId === x.id && f.mime.startsWith("image/"))) && (
          <>
            <H>Zdjęcia usterek</H>
            <div className="grid grid-cols-3 gap-3">
              {defects.flatMap((x, i) =>
                d.files
                  .filter((f) => f.defectId === x.id && f.mime.startsWith("image/"))
                  .map((f) => (
                    <figure key={f.id} className="break-inside-avoid">
                      <img src={fileUrl(f.id, "preview")} alt="" className="aspect-[4/3] w-full rounded object-cover" />
                      <figcaption className="mt-0.5 text-[11px] text-neutral-600">
                        Nr {i + 1} · {f.role === "after" ? "po poprawce" : f.role === "annotated" ? "oznaczone" : "przed"}
                        {f.caption ? ` – ${f.caption}` : ""}
                      </figcaption>
                    </figure>
                  )),
              )}
            </div>
          </>
        )}

        {photos.length > 0 && (
          <>
            <H>Dokumentacja zdjęciowa</H>
            <div className="grid grid-cols-2 gap-3">
              {photos.map((f, i) => (
                <figure key={f.id} className="break-inside-avoid">
                  <img src={fileUrl(f.id, "preview")} alt="" className="aspect-[4/3] w-full rounded object-cover" />
                  <figcaption className="mt-0.5 text-[11px] text-neutral-600">
                    Fot. {i + 1}
                    {f.caption ? ` – ${f.caption}` : ""}
                  </figcaption>
                </figure>
              ))}
            </div>
          </>
        )}

        {checklists.map((c) => (
          <div key={c.id} className="break-inside-avoid">
            <H>Checklista: {c.name}</H>
            <ul>
              {c.items.map((i) => (
                <li key={i.id} className="flex gap-2">
                  <span className="font-mono">{i.checked ? "☑" : "☐"}</span> {i.text}
                </li>
              ))}
            </ul>
          </div>
        ))}

        <footer className="mt-10 flex justify-between border-t border-neutral-300 pt-3 text-[11px] text-neutral-500">
          <span>EL-VISION · {d.user.name}</span>
          <span>Wygenerowano {fmtDate(new Date().toISOString().slice(0, 10))}</span>
        </footer>
      </article>
    </div>
  );
}

const H = ({ children }: { children: React.ReactNode }) => <h2 className="mb-2 mt-6 border-b border-neutral-300 pb-1 text-sm font-bold uppercase tracking-wide">{children}</h2>;

function Row({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="flex gap-2">
      <span className="w-28 shrink-0 text-neutral-500">{label}:</span>
      <span className="font-medium">{value || "—"}</span>
    </div>
  );
}
