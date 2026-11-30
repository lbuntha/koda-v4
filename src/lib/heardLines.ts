/**
 * Lines a skill said with no recording, in a language other than English.
 *
 * Voice Studio lists a skill's lines from what it can know ahead of time —
 * lesson intros, and whatever the skill declares. A skill also says sentences
 * built at play time: "touch each rocket", a hint naming the next number. Those
 * are found the simple way: someone plays the skill in Khmer, and every
 * sentence that had to fall back is noted here, on that device, for Studio to
 * offer. Nothing leaves the device.
 *
 * Bounded, because it runs on every device: a few hundred short strings per
 * skill and language at most, oldest dropped first.
 */

const STORE = "koda_heard_lines_v1";
const MAX_PER_SKILL = 300;

type Heard = Record<string, string[]>;

const read = (): Heard => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? "{}") as Heard;
  } catch {
    return {};
  }
};

const write = (all: Heard) => {
  try {
    localStorage.setItem(STORE, JSON.stringify(all));
  } catch {
    /* Storage full: the line is simply not offered in Studio. */
  }
};

const slot = (skillId: string, lang: string) => `${skillId}|${lang}`;
const clean = (text: string) => text.trim().replace(/\s+/g, " ");

/** Note a sentence the skill said without a recording. Never throws. */
export function noteHeardLine(skillId: string, lang: string, text: string): void {
  const line = clean(text);
  if (!skillId || !line) return;
  const all = read();
  const key = slot(skillId, lang);
  const lines = (all[key] ?? []).filter((l) => l !== line);
  lines.push(line);
  all[key] = lines.slice(-MAX_PER_SKILL);
  write(all);
}

/** What this device heard a skill say without a recording, oldest first. */
export const heardLines = (skillId: string, lang: string): string[] => read()[slot(skillId, lang)] ?? [];

/** Forget one line (it was recorded) or all of a skill's. */
export function forgetHeardLines(skillId: string, lang: string, text?: string): void {
  const all = read();
  const key = slot(skillId, lang);
  if (text === undefined) delete all[key];
  else all[key] = (all[key] ?? []).filter((l) => l !== clean(text));
  write(all);
}
