import type { Line } from "./questions";
import { tPre } from "./i18n";

/** A question's sentence, in the language on screen. */
export const words = (line: Line): string =>
  tPre(line.key, Object.fromEntries(Object.entries(line.words ?? {}).map(([name, key]) => [name, tPre(key)])));
