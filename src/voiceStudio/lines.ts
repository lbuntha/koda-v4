import { BASE_LANGUAGE } from '../lib/i18n';
import { PRE_K } from '../lib/grades';
import { localizeLesson } from '../lib/lessonText';
import { clipUrl } from '../lib/voiceClips';
import { declaredVoiceLines } from './declared';
import type { Skill, VoiceLine } from '../skills/types';

/** What Studio needs to list lines: a skill, or the shared voice dressed as one. */
export type VoiceSource = {
  manifest: { id: string };
  lessons: Skill['lessons'];
  voiceLines?: Skill['voiceLines'];
  opensWithQuestion?: boolean;
};

/**
 * Every line Voice Studio offers for one skill in one language, and where each
 * stands. Pure: the page feeds it the skill, the device's heard lines and the
 * server's rows.
 */

/** Where Studio learned of a line. */
export type LineSource = 'intro' | 'skill' | 'heard' | 'saved';
export type LineStatus = 'missing' | 'draft' | 'approved';

/** A row as the server keeps it. */
export interface SavedLine {
  text: string;
  base: string;
  clipId: string;
  status: 'draft' | 'approved';
  group?: string | null;
  updatedAt?: string;
}

export interface StudioLine {
  /** The sentence as the app says it — the recording's key. */
  text: string;
  /** The English it comes from; empty when only heard in the app. */
  base: string;
  source: LineSource;
  /** What the line belongs to, for a person scanning the list ("Count the Row"). */
  label?: string;
  group?: string;
  saved?: SavedLine;
  status: LineStatus;
  /** Recorded against English that has since changed. */
  changed: boolean;
  /** Where its recording is kept: the skill, or `common` for a sound every skill reuses. */
  owner?: string;
  /** The skills that say this very sentence, when it is more than one. */
  skills?: string[];
  /** A recording of the words this line had before they were corrected. Nobody hears it. */
  stale?: SavedLine;
  /** The youngest grade that hears this line (-1 is Pre-K, 0 Kindergarten, to 12). */
  grade: number;
}

/** The app looks clips up with this spacing rule; Studio must key the same way. */
export const lineKey = (text: string): string =>
  text.trim().replace(/\s+/g, ' ');

/** Grade from age: a six-year-old is in Grade 1, five is Kindergarten, younger is Pre-K. */
export const gradeOfAge = (age: number): number =>
  Math.min(12, Math.max(PRE_K, Math.round(age) - 5));

/**
 * Which grade first hears each English line. A line found in a lesson takes the
 * youngest lesson it is in; anything else (built while playing, praise, hints)
 * takes the skill's youngest lesson, since any child of the skill may hear it.
 */
export function lineGrades(skill: VoiceSource): {
  of: (base: string) => number;
  youngest: number;
} {
  const byText = new Map<string, number>();
  let youngest = 12;
  const walk = (value: unknown, grade: number) => {
    if (typeof value === 'string') {
      const key = lineKey(value);
      if (key) byText.set(key, Math.min(byText.get(key) ?? 12, grade));
    } else if (Array.isArray(value)) value.forEach((v) => walk(v, grade));
    else if (value && typeof value === 'object')
      Object.values(value).forEach((v) => walk(v, grade));
  };
  for (const lesson of skill.lessons) {
    const grade = gradeOfAge(lesson.ageBand?.[0] ?? 6);
    youngest = Math.min(youngest, grade);
    walk(lesson, grade);
  }
  if (!skill.lessons.length) youngest = 1;
  return {
    of: (base) => (base ? (byText.get(lineKey(base)) ?? youngest) : youngest),
    youngest,
  };
}

const introLines = (
  skill: VoiceSource,
  lang: string,
): (VoiceLine & { label: string })[] =>
  skill.lessons.flatMap((lesson) => {
    const play = (
      lesson.params as { play?: { audioPrompt?: unknown } } | undefined
    )?.play;
    const base = typeof play?.audioPrompt === 'string' ? play.audioPrompt : '';
    // Lessons for 4 and 5 open with the question itself, not an intro.
    if (!base || (lesson.ageBand?.[1] ?? 6) <= 5) return [];
    if (lang === BASE_LANGUAGE)
      return [{ text: base, base, label: lesson.title }];
    const local = localizeLesson(skill.manifest.id, lesson, lang);
    const text = (local.params as { play?: { audioPrompt?: unknown } }).play
      ?.audioPrompt;
    // Not translated yet: the app would say the English.
    if (
      typeof text !== 'string' ||
      !text.trim() ||
      lineKey(text) === lineKey(base)
    )
      return [];
    return [{ text, base, label: local.title }];
  });

export function studioLines(
  skill: VoiceSource,
  lang: string,
  heard: readonly string[],
  saved: readonly SavedLine[],
): StudioLine[] {
  const byText = new Map(saved.map((row) => [lineKey(row.text), row]));
  const grades = lineGrades(skill);
  const seen = new Set<string>();
  const out: StudioLine[] = [];
  const add = (line: VoiceLine & { label?: string }, source: LineSource) => {
    const key = lineKey(line.text);
    if (!key || seen.has(key)) return;
    seen.add(key);
    const row = byText.get(key);
    out.push({
      text: key,
      base: line.base ? lineKey(line.base) : '',
      source,
      label: line.label,
      group: line.group ?? row?.group ?? undefined,
      saved: row,
      // English that ships with the app is already heard; it can still be recorded again.
      status:
        row?.status ??
        (lang === BASE_LANGUAGE && clipUrl(key) ? 'approved' : 'missing'),
      changed: Boolean(
        row &&
        row.base &&
        line.base &&
        lineKey(row.base) !== lineKey(line.base),
      ),
      grade: grades.of(line.base),
    });
  };
  // An intro nobody hears is not offered: a recording of it would never play.
  if (!skill.opensWithQuestion)
    for (const line of introLines(skill, lang)) add(line, 'intro');
  for (const line of skill.voiceLines?.(lang) ?? []) add(line, 'skill');
  // What the skill declares it says (voice.json), matched to its own catalog.
  for (const line of declaredVoiceLines(skill.manifest.id, lang).lines)
    add(line, 'skill');
  for (const text of heard) add({ text, base: '' }, 'heard');
  // Recorded, then the words were corrected: that line is to be recorded again.
  const replaced = attachStale(out, saved);
  // Recorded once, no longer said: still listed, so it can be removed.
  for (const row of saved)
    if (!replaced.has(row.text))
    add(
      { text: row.text, base: row.base, group: row.group ?? undefined },
      'saved',
    );
  return out;
}

/**
 * Recordings whose words have changed since, each put on the line that took its
 * place: the same English, said another way now. Returns the rows placed.
 */
export function attachStale(
  lines: StudioLine[],
  saved: readonly SavedLine[],
): Set<string> {
  const said = new Set(lines.map((l) => l.text));
  const waiting = new Map(
    lines
      .filter((l) => l.base && !l.saved && l.status === 'missing')
      .map((l) => [`${l.group ?? ''}|${l.base}`, l]),
  );
  const placed = new Set<string>();
  for (const row of saved) {
    if (!row.base || said.has(lineKey(row.text))) continue;
    const line = waiting.get(`${row.group ?? ''}|${lineKey(row.base)}`);
    if (!line || line.stale) continue;
    line.stale = row;
    placed.add(row.text);
  }
  return placed;
}

export interface LineCounts {
  all: number;
  missing: number;
  draft: number;
  approved: number;
  changed: number;
}

export const countLines = (lines: readonly StudioLine[]): LineCounts => ({
  all: lines.length,
  missing: lines.filter((l) => l.status === 'missing').length,
  draft: lines.filter((l) => l.status === 'draft').length,
  approved: lines.filter((l) => l.status === 'approved').length,
  changed: lines.filter((l) => l.changed || l.stale).length,
});
