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

/* ------------------------------------------------------------------ courses and units (docs/LANGUAGE_PATH_PLAN.md) */

export interface StudioCourse {
  id: string;
  language: string;
  title: Record<string, string>;
  order: number;
  published: boolean;
}

export interface UnitTagIn {
  framework: string;
  stage: string;
  code: string;
  label: string;
}

/** A unit as the Studio edits it. */
export interface UnitIn {
  title: Record<string, string>;
  order: number;
  stops: string[];
  tags: UnitTagIn[];
}

export interface StudioUnit extends UnitIn {
  id: string;
  course: string;
  published: boolean;
  publishedAt: string | null;
  updatedAt: string | null;
  /** Why the unit's structure cannot go live yet. Empty: it can. */
  problems: string[];
}

const paths = async <T>(path: string, options: { method?: "GET" | "POST" | "PUT"; body?: unknown } = {}): Promise<T> =>
  request<T>(`/paths/studio${path}`, { ...options, token: await accessToken(), timeoutMs: 20_000 });

export const PathStudioAPI = {
  courses: () => paths<{ courses: StudioCourse[]; canPublish: boolean }>("/courses"),
  units: (course: string) => paths<{ units: StudioUnit[]; canPublish: boolean }>(`/${course}`),
  saveUnit: (course: string, unit: string, body: UnitIn) => paths<StudioUnit>(`/${course}/units/${unit}`, { method: "PUT", body }),
  publishUnit: (course: string, unit: string) => paths<StudioUnit>(`/${course}/units/${unit}/publish`, { method: "POST" }),
  unpublishUnit: (course: string, unit: string) => paths<StudioUnit>(`/${course}/units/${unit}/unpublish`, { method: "POST" }),
  unitStops: (course: string, unit: string) => paths<{ stops: StudioStop[]; problems: Record<string, string[]> }>(`/${course}/units/${unit}/stops`),
  saveStop: (course: string, id: string, draft: StopDraft) => paths<StudioStop>(`/${course}/stops/${id}`, { method: "PUT", body: draft }),
  publishStop: (course: string, id: string) => paths<StudioStop>(`/${course}/stops/${id}/publish`, { method: "POST" }),
  unpublishStop: (course: string, id: string) => paths<StudioStop>(`/${course}/stops/${id}/unpublish`, { method: "POST" }),
};
