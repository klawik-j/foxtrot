import clsx from "clsx";
import { ArrowUpRight, ChevronLeft, ChevronRight, Circle, Download, FileText, ImagePlus, Loader2, Paperclip, PenLine, Pencil, Trash2, Type, Undo2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FileRow } from "@el/shared";
import { fileUrl } from "../lib/api";
import { useData, useMutate } from "../lib/data";
import { fmtDateTime } from "../lib/dates";
import { Button, IconButton, Input, Modal } from "./ui";

type UploadMeta = Parameters<ReturnType<typeof useMutate>["upload"]>[1];

export function UploadButton({
  meta,
  accept = "image/*",
  label = "Dodaj zdjęcia",
  icon,
  multiple = true,
  size = "sm",
  variant = "secondary",
  onUploaded,
}: {
  meta: UploadMeta;
  accept?: string;
  label?: string;
  icon?: React.ReactNode;
  multiple?: boolean;
  size?: "sm" | "md";
  variant?: "secondary" | "primary" | "ghost";
  onUploaded?: (f: FileRow) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const m = useMutate();
  const [busy, setBusy] = useState(0);
  const onFiles = async (list: FileList | null) => {
    if (!list) return;
    const files = Array.from(list);
    setBusy(files.length);
    for (const f of files) {
      const row = await m.upload(f, meta);
      if (row) onUploaded?.(row);
      setBusy((n) => n - 1);
    }
    if (ref.current) ref.current.value = "";
  };
  return (
    <>
      <input ref={ref} type="file" hidden accept={accept} multiple={multiple} onChange={(e) => onFiles(e.target.files)} />
      <Button size={size} variant={variant} disabled={busy > 0} icon={busy ? <Loader2 size={16} className="animate-spin" /> : (icon ?? <ImagePlus size={16} />)} onClick={() => ref.current?.click()}>
        {busy ? `Wysyłanie (${busy})…` : label}
      </Button>
    </>
  );
}

export const isImage = (f: FileRow) => f.mime.startsWith("image/");

export function PhotoGrid({ files, small, emptyText }: { files: FileRow[]; small?: boolean; emptyText?: string }) {
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  const photos = files.filter(isImage);
  if (!photos.length) return emptyText ? <p className="text-sm text-muted">{emptyText}</p> : null;
  return (
    <>
      <div className={clsx("grid gap-2", small ? "grid-cols-4 sm:grid-cols-6" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4")}>
        {photos.map((f, i) => (
          <button key={f.id} onClick={() => setOpenIdx(i)} className="group relative aspect-square overflow-hidden rounded-xl bg-surface-2">
            <img src={fileUrl(f.id, "thumb")} alt={f.caption ?? f.name} loading="lazy" className="h-full w-full object-cover transition group-hover:scale-105" />
            {f.role === "annotated" && <span className="absolute left-1.5 top-1.5 rounded bg-accent px-1.5 text-[10px] font-bold text-black">OZNACZONE</span>}
            {(f.role === "before" || f.role === "after") && (
              <span className={clsx("absolute left-1.5 top-1.5 rounded px-1.5 text-[10px] font-bold", f.role === "after" ? "bg-green-400 text-black" : "bg-red-400 text-black")}>{f.role === "after" ? "PO" : "PRZED"}</span>
            )}
            {f.caption && !small && <span className="absolute inset-x-0 bottom-0 truncate bg-gradient-to-t from-black/80 px-2 pb-1.5 pt-4 text-left text-xs">{f.caption}</span>}
          </button>
        ))}
      </div>
      {openIdx !== null && photos[openIdx] && <PhotoViewer files={photos} index={openIdx} onIndex={setOpenIdx} onClose={() => setOpenIdx(null)} />}
    </>
  );
}

function PhotoViewer({ files, index, onIndex, onClose }: { files: FileRow[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const f = files[index];
  const m = useMutate();
  const [caption, setCaption] = useState(f.caption ?? "");
  const [annotate, setAnnotate] = useState(false);
  useEffect(() => setCaption(f.caption ?? ""), [f.id, f.caption]);
  const d = useData();
  const original = f.parentId ? d.files.find((x) => x.id === f.parentId) : undefined;

  if (annotate) return <Annotator file={f} onClose={() => setAnnotate(false)} onSaved={onClose} />;
  return (
    <Modal
      open
      wide
      onClose={onClose}
      title={`Zdjęcie ${index + 1} / ${files.length}`}
      footer={
        <>
          <Button
            variant="danger"
            icon={<Trash2 size={16} />}
            className="mr-auto"
            onClick={() => {
              if (!confirm("Usunąć zdjęcie?")) return;
              m.removeFile(f.id);
              onClose();
            }}
          >
            Usuń
          </Button>
          <a href={fileUrl(f.id, "download")} className="inline-flex h-11 items-center gap-1.5 rounded-xl px-3 text-sm text-muted hover:bg-surface-2 hover:text-fg">
            <Download size={16} /> Oryginał
          </a>
          <Button icon={<PenLine size={16} />} onClick={() => setAnnotate(true)}>
            Oznacz na zdjęciu
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="relative flex items-center justify-center rounded-xl bg-black">
          <img src={fileUrl(f.id, "preview")} alt={f.caption ?? ""} className="max-h-[60dvh] w-auto rounded-xl object-contain" />
          {files.length > 1 && (
            <>
              <IconButton label="Poprzednie" className="absolute left-2 bg-black/50 text-white" onClick={() => onIndex((index - 1 + files.length) % files.length)}>
                <ChevronLeft />
              </IconButton>
              <IconButton label="Następne" className="absolute right-2 bg-black/50 text-white" onClick={() => onIndex((index + 1) % files.length)}>
                <ChevronRight />
              </IconButton>
            </>
          )}
        </div>
        <div className="flex gap-2">
          <Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Opis zdjęcia" />
          <Button disabled={caption === (f.caption ?? "")} onClick={() => m.updateFile(f.id, { caption: caption || null })}>
            Zapisz opis
          </Button>
        </div>
        <p className="text-xs text-muted">
          Dodano {fmtDateTime(f.createdAt)} · {f.width && f.height ? `${f.width}×${f.height}px · ` : ""}
          {(f.size / 1024 / 1024).toFixed(1)} MB{original ? " · kopia z oznaczeniami (oryginał zachowany)" : ""}
        </p>
      </div>
    </Modal>
  );
}

type Shape = { type: "arrow" | "circle" | "pen" | "text"; color: string; pts: [number, number][]; text?: string };

function Annotator({ file, onClose, onSaved }: { file: FileRow; onClose: () => void; onSaved: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [shapes, setShapes] = useState<Shape[]>([]);
  const [draft, setDraft] = useState<Shape | null>(null);
  const [tool, setTool] = useState<Shape["type"]>("arrow");
  const [color, setColor] = useState("#ef4444");
  const [saving, setSaving] = useState(false);
  const m = useMutate();

  useEffect(() => {
    const img = new Image();
    img.onload = () => {
      imgRef.current = img;
      const c = canvasRef.current!;
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      redraw([]);
    };
    img.src = fileUrl(file.id, "preview");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id]);

  const redraw = (list: Shape[]) => {
    const c = canvasRef.current;
    const img = imgRef.current;
    if (!c || !img) return;
    const ctx = c.getContext("2d")!;
    ctx.drawImage(img, 0, 0);
    const lw = Math.max(4, c.width / 220);
    for (const s of list) {
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = lw;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      const [a, b] = [s.pts[0], s.pts[s.pts.length - 1]];
      if (s.type === "pen") {
        ctx.beginPath();
        s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      } else if (s.type === "circle") {
        ctx.beginPath();
        ctx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2 || 1, Math.abs(b[1] - a[1]) / 2 || 1, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (s.type === "arrow") {
        const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        const head = lw * 5;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(b[0], b[1]);
        ctx.lineTo(b[0] - head * Math.cos(ang - 0.45), b[1] - head * Math.sin(ang - 0.45));
        ctx.lineTo(b[0] - head * Math.cos(ang + 0.45), b[1] - head * Math.sin(ang + 0.45));
        ctx.closePath();
        ctx.fill();
      } else if (s.type === "text" && s.text) {
        const size = Math.max(20, c.width / 28);
        ctx.font = `bold ${size}px sans-serif`;
        ctx.lineWidth = size / 6;
        ctx.strokeStyle = "rgba(0,0,0,0.85)";
        ctx.strokeText(s.text, a[0], a[1]);
        ctx.fillText(s.text, a[0], a[1]);
      }
    }
  };

  useEffect(() => redraw(draft ? [...shapes, draft] : shapes));

  const pos = (e: React.PointerEvent): [number, number] => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * c.width, ((e.clientY - r.top) / r.height) * c.height];
  };

  const down = (e: React.PointerEvent) => {
    e.preventDefault();
    const p = pos(e);
    if (tool === "text") {
      const text = prompt("Tekst na zdjęciu:");
      if (text) setShapes((s) => [...s, { type: "text", color, pts: [p], text }]);
      return;
    }
    (e.target as Element).setPointerCapture(e.pointerId);
    setDraft({ type: tool, color, pts: [p, p] });
  };
  const move = (e: React.PointerEvent) => {
    if (!draft) return;
    const p = pos(e);
    setDraft({ ...draft, pts: draft.type === "pen" ? [...draft.pts, p] : [draft.pts[0], p] });
  };
  const up = () => {
    if (draft) {
      const [a, b] = [draft.pts[0], draft.pts[draft.pts.length - 1]];
      const tiny = draft.type !== "pen" && Math.hypot(b[0] - a[0], b[1] - a[1]) < 8;
      if (!tiny) setShapes((s) => [...s, draft]);
    }
    setDraft(null);
  };

  const save = async () => {
    const c = canvasRef.current!;
    setSaving(true);
    const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.9));
    if (blob) {
      await m.upload(blob, {
        name: file.name.replace(/\.[^.]+$/, "") + "-oznaczone.jpg",
        scopeId: file.scopeId,
        visitId: file.visitId,
        defectId: file.defectId,
        parentId: file.parentId ?? file.id,
        role: "annotated",
        caption: file.caption,
      });
    }
    setSaving(false);
    onSaved();
  };

  const tools: { t: Shape["type"]; icon: React.ReactNode; label: string }[] = [
    { t: "arrow", icon: <ArrowUpRight size={18} />, label: "Strzałka" },
    { t: "circle", icon: <Circle size={18} />, label: "Kółko" },
    { t: "pen", icon: <Pencil size={18} />, label: "Pisak" },
    { t: "text", icon: <Type size={18} />, label: "Tekst" },
  ];

  return (
    <Modal
      open
      wide
      onClose={onClose}
      title="Oznacz na zdjęciu"
      footer={
        <>
          <span className="mr-auto self-center text-xs text-muted">Oryginał zostaje bez zmian – zapisujemy kopię.</span>
          <Button variant="ghost" onClick={onClose}>
            Anuluj
          </Button>
          <Button variant="primary" disabled={saving || !shapes.length} onClick={save}>
            {saving ? "Zapisywanie…" : "Zapisz kopię"}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {tools.map((x) => (
            <Button key={x.t} size="sm" variant={tool === x.t ? "primary" : "secondary"} icon={x.icon} onClick={() => setTool(x.t)}>
              {x.label}
            </Button>
          ))}
          <div className="ml-auto flex items-center gap-1.5">
            {["#ef4444", "#facc15", "#22c55e", "#3b82f6", "#ffffff"].map((c) => (
              <button key={c} aria-label={c} onClick={() => setColor(c)} className={clsx("h-7 w-7 rounded-full", color === c && "ring-2 ring-fg ring-offset-2 ring-offset-surface")} style={{ background: c }} />
            ))}
            <IconButton label="Cofnij" onClick={() => setShapes((s) => s.slice(0, -1))} disabled={!shapes.length}>
              <Undo2 size={18} />
            </IconButton>
          </div>
        </div>
        <canvas ref={canvasRef} onPointerDown={down} onPointerMove={move} onPointerUp={up} className="w-full touch-none rounded-xl bg-black" />
      </div>
    </Modal>
  );
}

export function AttachmentList({ files }: { files: FileRow[] }) {
  const m = useMutate();
  if (!files.length) return null;
  return (
    <ul className="flex flex-col gap-1.5">
      {files.map((f) => (
        <li key={f.id} className="flex items-center gap-2 rounded-xl bg-surface-2 px-3 py-2 text-sm">
          {isImage(f) ? <img src={fileUrl(f.id, "thumb")} className="h-8 w-8 rounded object-cover" alt="" /> : <FileText size={18} className="text-muted" />}
          <a href={fileUrl(f.id, "original")} target="_blank" rel="noreferrer" className="flex-1 truncate hover:underline">
            {f.name}
          </a>
          <IconButton label="Usuń plik" onClick={() => confirm("Usunąć plik?") && m.removeFile(f.id)}>
            <Trash2 size={15} />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}

export const AttachIcon = Paperclip;
