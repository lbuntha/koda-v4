/** The Khmer Path Studio's calls to the server. Staff only, never cached, never quiet: a failed action must be seen. */

import { accessToken, request } from "../../lib/sync";
import type { StopDraft } from "../content";

export interface StudioStop {
  id: string;
  draft: StopDraft;
  rev: number;
  publishedRev: number | null;
  publishedAt: string | null;
  updatedAt: string;
  updatedBy?: string | null;
  /** Saved since it was published: children still read the older revision. */
  changed: boolean;
}

export interface StudioList {
  stops: StudioStop[];
  /** Why each stop cannot go live yet, by stop id. Empty: it can. */
  problems: Record<string, string[]>;
  /** This account may publish (the Koda owner). */
  canPublish: boolean;
}

const call = async <T>(path: string, options: { method?: "GET" | "POST" | "PUT"; body?: unknown } = {}): Promise<T> =>
  request<T>(`/khmer-path/studio${path}`, { ...options, token: await accessToken(), timeoutMs: 20_000 });

export const KhmerPathStudioAPI = {
  list: () => call<StudioList>("/stops"),
  save: (id: string, draft: StopDraft) => call<StudioStop>(`/stops/${id}`, { method: "PUT", body: draft }),
  publish: (id: string) => call<StudioStop>(`/stops/${id}/publish`, { method: "POST" }),
  unpublish: (id: string) => call<StudioStop>(`/stops/${id}/unpublish`, { method: "POST" }),
};
