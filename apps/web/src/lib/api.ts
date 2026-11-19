import type { EntityName } from "@el/shared";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  const res = await fetch(path, {
    credentials: "same-origin",
    ...rest,
    headers: json !== undefined ? { "content-type": "application/json", ...rest.headers } : rest.headers,
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      message = (await res.json()).error ?? message;
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, message);
  }
  return res.json() as Promise<T>;
}

export const entityApi = {
  create: <T>(entity: EntityName, data: unknown) => api<T>(`/api/${entity}`, { method: "POST", json: data }),
  update: <T>(entity: EntityName, id: string, patch: unknown) => api<T>(`/api/${entity}/${id}`, { method: "PATCH", json: patch }),
  remove: (entity: EntityName, id: string) => api(`/api/${entity}/${id}`, { method: "DELETE" }),
};

export const fileUrl = (id: string, variant: "thumb" | "preview" | "original" | "download" = "preview") => `/api/files/${id}/${variant}`;

export function uid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto && window.isSecureContext) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}
