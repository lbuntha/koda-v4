import type { Unit } from "../../../kit/board/question";
import { COLUMNS } from "./columns";
import { DATA } from "./data";
import { FACTS, STORIES } from "./facts";
import { GROUPS } from "./groups";
import { MEASURING } from "./measuring";
import { NUMBERS } from "./numbers";
import { SHAPE_UNITS } from "./shapes";

/** The lesson each unit's challenge draws on: its hint and its praise are used. */
const CHALLENGES: Readonly<Record<string, string>> = {
  m01: "04", m02: "01", m03: "02", m04: "05", m05: "04", m06: "01", m08: "03", m09: "06", m10: "06", m11: "03", m12: "05", m13: "04",
  m14: "05", m15: "06", m16: "05", m17: "04", m18: "03", m19: "05", m20: "03", m21: "03", m22: "05", m23: "05",
};
export const lessonOf = (mode: string): string => (mode.endsWith("challenge") ? `${mode.slice(0, 3)}-${CHALLENGES[mode.slice(0, 3)]}` : mode);

/** Every kind of question, by the lesson that teaches it. `mNN-challenge` is the last one in practice. */
export const MAKERS: Unit = { ...NUMBERS, ...FACTS, ...STORIES, ...COLUMNS, ...GROUPS, ...MEASURING, ...SHAPE_UNITS, ...DATA };
