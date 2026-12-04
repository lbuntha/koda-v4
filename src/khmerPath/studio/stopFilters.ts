/**
 * A unit's stop list in the Language Studio: what each stop is called, where it
 * stands, and what it still needs, so the list can be searched and filtered
 * the way the Library Studio's front page is.
 */

import { letterById } from "../letters";
import { isCheck, missingPictures, missingVoices } from "./aiFill";
import type { CourseSettings } from "./ClipControls";
import type { StudioStop } from "./studioApi";

/** What a stop shows in lists: its symbol, a built-in letter, or its id until it has one. */
export const symbolOf = (id: string, row: StudioStop | undefined) => row?.draft.symbol || letterById(id)?.letter || id;

/** A stop's name in lists: its title in the Studio's language, else in the course's, else its symbol or id. */
export const stopName = (id: string, row: StudioStop | undefined, uiLang: string, courseLang: string, t: (key: string) => string) => {
  const title = row?.draft.title ?? {};
  return title[uiLang] || title[courseLang] || (isCheck(id) ? t("khmerPathStudio.checkStop") : symbolOf(id, row));
};

export type StopStatus = "empty" | "draft" | "ready" | "live" | "changed";

export interface StopFacts {
  status: StopStatus;
  missingVoices: number;
  missingPictures: number;
}

export function stopFacts(row: StudioStop | undefined, problems: string[] | undefined, course: CourseSettings): StopFacts {
  if (!row) return { status: "empty", missingVoices: 0, missingPictures: 0 };
  const status: StopStatus = row.publishedRev ? (row.changed ? "changed" : "live") : problems && problems.length === 0 ? "ready" : "draft";
  return {
    status,
    missingVoices: missingVoices(row.draft, row.id, course.language, course.help).length,
    missingPictures: missingPictures(row.draft, row.id, course.help).length,
  };
}

export const STOP_FILTERS = ["all", "notChecked", "ready", "live", "missingVoices", "missingPictures"] as const;
export type StopFilter = (typeof STOP_FILTERS)[number];

export function passesFilter(facts: StopFacts, filter: StopFilter): boolean {
  switch (filter) {
    case "notChecked":
      return facts.status === "draft" || facts.status === "empty";
    case "ready":
      return facts.status === "ready";
    case "live":
      return facts.status === "live" || facts.status === "changed";
    case "missingVoices":
      return facts.missingVoices > 0;
    case "missingPictures":
      return facts.missingPictures > 0;
    default:
      return true;
  }
}

/** The search: any of the stop's titles, its symbol, its id, or any word or sentence in it. */
export function stopMatches(id: string, row: StudioStop | undefined, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const d = row?.draft;
  const texts = [
    id,
    d?.symbol ?? "",
    ...Object.values(d?.title ?? {}),
    d?.meet?.word?.text ?? "",
    ...(d?.meet?.more ?? []).map((w) => w.text),
    ...(d ? [...d.words, ...d.build, ...d.sentences].map((x) => x.text) : []),
  ];
  return texts.some((x) => x.toLowerCase().includes(q));
}
