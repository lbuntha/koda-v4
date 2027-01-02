import { useEffect, useState, useSyncExternalStore } from 'react';

import { withGrade } from '../lib/grades';
import { BASE_LANGUAGE, skillLanguage, translate } from '../lib/i18n';
import { COMMON_VOICE } from '../lib/voiceClips';
import { loadSkill, SKILLS } from '../skills/registry';
import { commonVoiceLines } from '../voice/common/lines';
import type { VoiceLine } from '../skills/types';
import { artVoiceLines } from './artLines';
import {
  attachStale,
  lineKey,
  studioLines,
  type SavedLine,
  type StudioLine,
} from './lines';

/**
 * Common sounds: recorded once, heard in every skill that says them.
 *
 * Praise, number words and "Your turn!" are the same sound everywhere. Some are
 * shared by design (`voice/common`); the rest are found here, by reading what
 * every skill says: a sentence two skills say word for word is one sound. The
 * player already looks in the common recordings after a skill's own, so a
 * recording kept as `common` is heard in all of them, with nothing to set up.
 */

/** Every skill's lines in one language, with nothing said about recordings. */
export type AllLines = ReadonlyMap<string, StudioLine[]>;

export interface SharedLine {
  text: string;
  base: string;
  /** Other English this same sentence stands for ("Cup" and "Glass" are both កែវ). */
  otherBases: string[];
  skills: string[];
  grade: number;
}

/** "Math Builders · Grade 2": the grade tells five skills of one name apart. */
export const skillName = (id: string): string => {
  const manifest = SKILLS.find((s) => s.manifest.id === id)?.manifest;
  return manifest ? withGrade(translate, manifest.name, manifest.grade) : id;
};

let version = 0;
const listeners = new Set<() => void>();
const cache = new Map<string, Promise<AllLines>>();

/** Words were corrected: every list built from them is out of date. */
export function wordsChanged() {
  version += 1;
  cache.clear();
  listeners.forEach((cb) => cb());
}
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
/** Moves when words are corrected in Voice Studio. */
export const useWordsVersion = () =>
  useSyncExternalStore(subscribe, () => version);

export function loadAllLines(lang: string): Promise<AllLines> {
  let found = cache.get(lang);
  if (!found) {
    found = (async () => {
      const out = new Map<string, StudioLine[]>();
      const skills = await Promise.all(
        SKILLS.map(({ manifest }) =>
          skillLanguage(manifest.id, lang) === lang
            ? loadSkill(manifest.id)
            : undefined,
        ),
      );
      for (const skill of skills) {
        if (!skill) continue;
        out.set(skill.manifest.id, studioLines(skill, lang, [], []));
        // A breath between skills, so the page stays quick to the touch.
        await new Promise((next) => setTimeout(next, 0));
      }
      return out;
    })();
    cache.set(lang, found);
    found.catch(() => cache.delete(lang));
  }
  return found;
}

/** Every skill's lines, or null while they load. The last set stays up while a new one is read. */
export function useAllLines(lang: string): AllLines | null {
  const words = useWordsVersion();
  const [state, setState] = useState<{ lang: string; all: AllLines } | null>(
    null,
  );
  useEffect(() => {
    let alive = true;
    loadAllLines(lang).then(
      (all) => alive && setState({ lang, all }),
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [lang, words]);
  return state?.lang === lang ? state.all : null;
}

/** A line with words in this language: an English-only sentence is not a translation of itself. */
const translated = (line: StudioLine) =>
  !line.group && Boolean(line.base) && line.text !== line.base;

/** Sentences more than one skill says, the most used first. */
export function sharedLines(
  all: AllLines,
  lang: string,
): Map<string, SharedLine> {
  const found = new Map<string, SharedLine>();
  if (lang === BASE_LANGUAGE) return found;
  for (const [id, lines] of all)
    for (const line of lines) {
      if (!translated(line)) continue;
      const seen = found.get(line.text);
      if (!seen) {
        found.set(line.text, {
          text: line.text,
          base: line.base,
          otherBases: [],
          skills: [id],
          grade: line.grade,
        });
        continue;
      }
      if (!seen.skills.includes(id)) seen.skills.push(id);
      if (line.base !== seen.base && !seen.otherBases.includes(line.base))
        seen.otherBases.push(line.base);
      seen.grade = Math.min(seen.grade, line.grade);
    }
  return new Map(
    [...found]
      .filter(([, line]) => line.skills.length > 1)
      .sort(([, a], [, b]) => b.skills.length - a.skills.length),
  );
}

/**
 * One skill's lines with the common sounds joined in: a sentence other skills
 * say too, or one already recorded as common, is recorded there. What the skill
 * recorded for itself stays its own.
 */
export function withCommon(
  skillId: string,
  lines: readonly StudioLine[],
  common: readonly SavedLine[],
  shared: ReadonlyMap<string, SharedLine>,
): StudioLine[] {
  const rows = new Map(common.map((row) => [lineKey(row.text), row]));
  const out = lines.map((line): StudioLine => {
    const use = line.group ? undefined : shared.get(line.text);
    const row = line.group ? undefined : rows.get(line.text);
    if (line.saved || (!use && !row))
      return { ...line, owner: skillId, skills: use?.skills };
    return {
      ...line,
      owner: COMMON_VOICE,
      skills: use?.skills,
      saved: row,
      status: row?.status ?? line.status,
    };
  });
  attachStale(
    out.filter((line) => line.owner === COMMON_VOICE),
    common,
  );
  return out;
}

export type CommonKind =
  'praise' | 'again' | 'numbers' | 'many' | 'names' | 'world';
export const COMMON_KINDS: readonly CommonKind[] = [
  'praise',
  'again',
  'numbers',
  'many',
  'names',
  'world',
];

/** The common sounds of one language, praise first, each with its kind. */
export function commonLines(
  lang: string,
  saved: readonly SavedLine[],
  shared: ReadonlyMap<string, SharedLine>,
): (StudioLine & { kind: CommonKind })[] {
  const art = new Set(artVoiceLines(lang).map((l) => lineKey(l.text)));
  const authored: VoiceLine[] = commonVoiceLines(lang);
  const numbers = new Set(
    authored
      .slice(authored.findIndex((l) => l.group))
      .filter((l) => !l.group)
      .map((l) => lineKey(l.text)),
  );
  const own = new Set(authored.map((l) => lineKey(l.text)));
  const lines = studioLines(
    {
      manifest: { id: COMMON_VOICE },
      lessons: [],
      voiceLines: () => [
        ...authored,
        ...[...shared.values()].map(({ text, base }) => ({ text, base })),
      ],
    },
    lang,
    [],
    // The Art tab keeps its recordings here too, and lists them itself.
    saved.filter((row) => !art.has(lineKey(row.text))),
  );
  const kindOf = (line: StudioLine): CommonKind => {
    if (line.group) return line.group === 'incorrect' ? 'again' : 'praise';
    if (numbers.has(line.text)) return 'numbers';
    if (own.has(line.text)) return 'world';
    return line.base.split(' ').length <= 2 && !/[.?!]$/.test(line.base)
      ? 'names'
      : 'many';
  };
  return lines
    .map((line) => {
      const use = line.group ? undefined : shared.get(line.text);
      return {
        ...line,
        owner: COMMON_VOICE,
        skills: use?.skills,
        grade: use?.grade ?? line.grade,
        kind: kindOf(line),
      };
    })
    .sort(
      (a, b) => COMMON_KINDS.indexOf(a.kind) - COMMON_KINDS.indexOf(b.kind),
    );
}

export interface TwoWording {
  base: string;
  variants: { text: string; skills: string[] }[];
}

/** English said in two or more ways, in different skills: one of them may be wrong. */
export function twoWordings(all: AllLines, lang: string): TwoWording[] {
  if (lang === BASE_LANGUAGE) return [];
  const byBase = new Map<string, Map<string, string[]>>();
  for (const [id, lines] of all)
    for (const line of lines) {
      if (!translated(line) || /\d/.test(line.base)) continue;
      const texts = byBase.get(line.base) ?? new Map<string, string[]>();
      byBase.set(line.base, texts);
      const skills = texts.get(line.text) ?? [];
      texts.set(line.text, skills);
      if (!skills.includes(id)) skills.push(id);
    }
  const uses = (w: TwoWording) =>
    w.variants.reduce((sum, v) => sum + v.skills.length, 0);
  return [...byBase]
    .filter(
      ([, texts]) =>
        texts.size > 1 && new Set([...texts.values()].flat()).size > 1,
    )
    .map(([base, texts]) => ({
      base,
      variants: [...texts]
        .map(([text, skills]) => ({ text, skills }))
        .sort((a, b) => b.skills.length - a.skills.length),
    }))
    .sort((a, b) => uses(b) - uses(a));
}
