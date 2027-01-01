import type { Unit } from "../../../kit/board";
import { NUMBERS } from "./numbers";
import { RIEL } from "./riel";
import { SUMS } from "./sums";

/** The lesson each unit's challenge draws on: its hint and its praise are used. */
const CHALLENGES: Readonly<Record<string, string>> = { m01: "03", m02: "04", m03: "03", m04: "03", m05: "03" };
export const lessonOf = (mode: string): string => (mode.endsWith("challenge") ? `${mode.slice(0, 3)}-${CHALLENGES[mode.slice(0, 3)]}` : mode);

/** Every kind of question on the work board, by the lesson that teaches it. Dividing (M09) has a board of its own. */
export const BOARD_MAKERS: Unit = { ...NUMBERS, ...SUMS, ...RIEL };
