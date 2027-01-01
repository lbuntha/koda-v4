import type { Unit } from "../../../kit/board";
import { MARKET } from "./money";
import { PAST } from "./past";
import { PLACES } from "./places";
import { TOWN } from "./town";

/** The lesson each unit's challenge draws on: its hint and its praise are used. */
const CHALLENGES: Readonly<Record<string, string>> = { c01: "03", c02: "03", c03: "03", c04: "03", c05: "02", c06: "05", c07: "02", c08: "02", c09: "05", c10: "03", c11: "05", c12: "03" };
export const lessonOf = (mode: string): string => (mode.endsWith("challenge") ? `${mode.slice(0, 3)}-${CHALLENGES[mode.slice(0, 3)]}` : mode);

/** Every kind of question, by the lesson that teaches it. */
export const MAKERS: Unit = { ...PLACES, ...TOWN, ...MARKET, ...PAST };
