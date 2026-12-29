import type { Line } from "./questions";
import { tArt } from "./i18n";

/** A question's sentence. */
export const words = (line: Line): string =>
  tArt(line.key, Object.fromEntries(Object.entries(line.words ?? {}).map(([name, key]) => [name, tArt(key)])));
