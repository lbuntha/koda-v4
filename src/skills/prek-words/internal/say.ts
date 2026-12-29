import type { Line } from "./questions";
import { tWords } from "./i18n";

/** A question's sentence. */
export const words = (line: Line): string =>
  tWords(line.key, Object.fromEntries(Object.entries(line.words ?? {}).map(([name, key]) => [name, tWords(key)])));
