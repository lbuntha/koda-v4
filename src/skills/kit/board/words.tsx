import { createContext, useContext } from "react";
import { translate } from "../../../lib/i18n";
import type { VoiceLine } from "../../types";
import en from "./locales/en.json";
import type { Line } from "./question";

type Vars = Record<string, string | number>;
/** The board's own labels, the same in every grade: `./locales`. */
export const kt = (key: string, vars?: Vars): string => translate(`board.${key}`, vars);

/** How a skill reads a line of its own. */
export type Say = (line: Line) => string;
/** A sentence, with any word inside it that has to be looked up as well. */
export const sayWith = (t: (key: string, vars?: Vars) => string): Say => ({ key, vars }) =>
  t(key, vars && Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, typeof v === "string" && v.startsWith("@") ? t(v.slice(1)) : v])));

/** The lessons' words belong to the skill on screen; the board only draws them. */
const Words = createContext<Say>(sayWith(kt));
export const WordsProvider = Words.Provider;
export const useSaid = (): Say => useContext(Words);

/** What the board says aloud in every grade, for the owner to record. */
export const boardVoiceLines = (lang: string): VoiceLine[] =>
  ["watch", "yourTurn", "again", ...Object.keys(en.nudge).map((key) => `nudge.${key}`)].map((key) => ({ text: translate(`board.${key}`, undefined, lang), base: translate(`board.${key}`, undefined, "en") }));
