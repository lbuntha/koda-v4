import type { Unit } from "../../../kit/board";
import { DESIGN } from "./design";
import { EARTH } from "./earth";
import { LIVING } from "./living";
import { PHYSICS } from "./physics";

/** The lesson each unit's challenge draws on: its hint and its praise are used. */
const CHALLENGES: Readonly<Record<string, string>> = { s01: "02", s02: "04", s03: "04", s04: "03", s05: "04", s06: "04", s07: "03", s08: "04", s09: "04", s10: "04", s11: "03", s12: "02" };
export const lessonOf = (mode: string): string => (mode.endsWith("challenge") ? `${mode.slice(0, 3)}-${CHALLENGES[mode.slice(0, 3)]}` : mode);

/** Every kind of question, by the lesson that teaches it. */
export const MAKERS: Unit = { ...DESIGN, ...PHYSICS, ...LIVING, ...EARTH };
