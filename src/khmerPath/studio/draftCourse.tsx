/**
 * The Studio plays drafts on the child's real path screens: a stop's Preview
 * step, and "Play this course". Progress lives in memory only and nothing goes
 * in the learning log, so trying a stop never touches a child's record.
 */

import React, { useMemo, useState } from "react";
import { KhmerPathPage } from "../KhmerPathPage";
import type { StopDraft } from "../content";
import type { CourseInfo, CourseView } from "../course";
import { normalizeContent } from "../items";
import type { PathProgressStore, PathRecord } from "../progress";
import type { PathUnit, PublishedStop } from "../readContent";

/** A draft as the path reads published content. */
export const draftContent = (id: string, draft: StopDraft): PublishedStop =>
  ({ ...draft, ...normalizeContent(draft), id, rev: 0, steps: draft.steps }) as unknown as PublishedStop;

export function draftCourseView(info: CourseInfo, units: readonly PathUnit[], drafts: Readonly<Record<string, StopDraft>>, pool?: DraftPool): CourseView {
  const all = { ...(pool?.drafts ?? {}), ...drafts };
  const content = Object.fromEntries(Object.entries(all).map(([id, d]) => [id, draftContent(id, d)]));
  return { ...info, units: [...units], content, poolUnits: pool?.units };
}

/** The rest of the course, for practice's wrong answers in a one-stop preview. */
export type DraftPool = { units: readonly PathUnit[]; drafts: Readonly<Record<string, StopDraft>> };

/** Progress kept in memory: a preview's taps count on screen and vanish when it closes. */
export function memoryProgress(onChange: () => void): PathProgressStore {
  let record: PathRecord = {};
  return {
    all: () => record,
    mark(stopId, step, at = Date.now()) {
      if (record[stopId]?.[step]) return;
      record = { ...record, [stopId]: { ...record[stopId], [step]: at } };
      onChange();
    },
  };
}

/** The real path, playing drafts, recording nothing. Opens on `startAt` when given. */
export const DraftPath: React.FC<{
  info: CourseInfo;
  units: readonly PathUnit[];
  drafts: Readonly<Record<string, StopDraft>>;
  startAt?: string;
  pool?: DraftPool;
  onExit(): void;
}> = ({ info, units, drafts, startAt, pool, onExit }) => {
  const [, setTick] = useState(0);
  const progress = useMemo(() => memoryProgress(() => setTick((n) => n + 1)), []);
  const course = useMemo(() => draftCourseView(info, units, drafts, pool), [info, units, drafts, pool]);
  return <KhmerPathPage course={course} progress={progress} practiceOnly isAuthor startAt={startAt} onExit={onExit} />;
};
