import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import type { AppData, EntityName, FileRow, InputOf, RowOf } from "@el/shared";
import { api, entityApi } from "./api";
import { uid } from "./api";
import { useToast } from "./toast";

export const DATA_KEY = ["data"];

export function useAppDataQuery() {
  return useQuery({
    queryKey: DATA_KEY,
    queryFn: () => api<AppData>("/api/data"),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
    retry: (count, err) => (err as { status?: number }).status !== 401 && count < 2,
  });
}

/** Only use below <DataGate>, where data is guaranteed to be loaded. */
export function useData(): AppData {
  return useAppDataQuery().data!;
}

type Patch<E extends EntityName> = Partial<InputOf<E>> & { _visitId?: string | null; _note?: string | null };

export function useMutate() {
  const qc = useQueryClient();
  const toast = useToast();

  const run = useCallback(
    async <T,>(optimistic: (d: AppData) => AppData, call: () => Promise<T>): Promise<T | undefined> => {
      await qc.cancelQueries({ queryKey: DATA_KEY });
      const prev = qc.getQueryData<AppData>(DATA_KEY);
      if (prev) qc.setQueryData<AppData>(DATA_KEY, optimistic(prev));
      try {
        return await call();
      } catch (e) {
        if (prev) qc.setQueryData(DATA_KEY, prev);
        toast.push((e as Error).message || "Nie udało się zapisać", "error");
        return undefined;
      } finally {
        qc.invalidateQueries({ queryKey: DATA_KEY });
      }
    },
    [qc, toast],
  );

  return useMemo(
    () => ({
      create<E extends EntityName>(entity: E, data: InputOf<E>) {
        const id = (data as { id?: string }).id ?? uid();
        const now = new Date().toISOString();
        const row = { ...data, id, createdAt: now, updatedAt: now };
        return run(
          (d) => ({ ...d, [entity]: [...(d[entity] as unknown[]), row] }),
          () => entityApi.create<RowOf<E>>(entity, { ...data, id }),
        );
      },
      update<E extends EntityName>(entity: E, id: string, patch: Patch<E>) {
        const clean = Object.fromEntries(Object.entries(patch).filter(([k]) => !k.startsWith("_")));
        return run(
          (d) => ({ ...d, [entity]: (d[entity] as { id: string }[]).map((r) => (r.id === id ? { ...r, ...clean } : r)) }),
          () => entityApi.update<RowOf<E>>(entity, id, patch),
        );
      },
      remove(entity: EntityName, id: string) {
        return run(
          (d) => ({ ...d, [entity]: (d[entity] as { id: string }[]).filter((r) => r.id !== id) }),
          () => entityApi.remove(entity, id),
        );
      },
      updateFile(id: string, patch: Partial<Pick<FileRow, "caption" | "role" | "visitId" | "defectId" | "invoiceId">>) {
        return run(
          (d) => ({ ...d, files: d.files.map((f) => (f.id === id ? { ...f, ...patch } : f)) }),
          () => api<FileRow>(`/api/files/${id}`, { method: "PATCH", json: patch }),
        );
      },
      removeFile(id: string) {
        return run(
          (d) => ({ ...d, files: d.files.filter((f) => f.id !== id) }),
          () => api(`/api/files/${id}`, { method: "DELETE" }),
        );
      },
      async upload(file: Blob, meta: { name?: string; scopeId?: string | null; visitId?: string | null; defectId?: string | null; invoiceId?: string | null; parentId?: string | null; role?: FileRow["role"]; caption?: string | null }) {
        const fd = new FormData();
        for (const [k, v] of Object.entries(meta)) if (v != null && k !== "name") fd.append(k, String(v));
        fd.append("file", file, meta.name ?? (file as File).name ?? "plik");
        try {
          const row = await api<FileRow>("/api/files", { method: "POST", body: fd });
          qc.setQueryData<AppData>(DATA_KEY, (d) => (d ? { ...d, files: [...d.files, row] } : d));
          return row;
        } catch (e) {
          toast.push((e as Error).message || "Nie udało się wysłać pliku", "error");
          return undefined;
        }
      },
      refresh: () => qc.invalidateQueries({ queryKey: DATA_KEY }),
    }),
    [run, qc, toast],
  );
}
