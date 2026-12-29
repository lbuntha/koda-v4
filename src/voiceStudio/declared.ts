import {
  BASE_LANGUAGE,
  catalogMessages,
  translate,
  type CatalogMessage,
  type TranslateVars,
} from '../lib/i18n';
import type { VoiceLine } from '../skills/types';

/**
 * A skill's declared English lines, found in its own catalog and said again in
 * another language — so every skill can be voiced without code of its own.
 *
 * Every skill lists what it says in `voice.json` (that is how its English is
 * recorded). Its words also live in its catalog, `skills.<id>.*`, in every
 * language it has. A declared line that *is* a catalog message — exactly, or a
 * message with its `{placeholders}` filled in ("Find 2 hidden objects." is
 * "Find {count} hidden objects.") — has a twin in the other language: the same
 * key, the same values. That twin is the line Voice Studio offers.
 *
 * A declared line whose message has no wording in `lang` is returned as
 * `untranslated`, so Studio can say how many lines wait on text. Reactions
 * (praise, "not quite") live in the catalog under `reactions.<group>.<n>`.
 */

interface Declared {
  prompts?: string[];
  phrases?: string[];
  groups?: Record<string, { phrases?: string[] }>;
  templates?: (string | { text: string; values?: (string | number)[] })[];
}

const declaredFiles = import.meta.glob<Declared>('../skills/*/voice.json', {
  eager: true,
  import: 'default',
});
const declaredFor = (skillId: string): Declared =>
  declaredFiles[`../skills/${skillId}/voice.json`] ?? {};

const norm = (text: string) => text.trim().replace(/\s+/g, ' ');
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

interface Pattern {
  key: string;
  regex: RegExp;
  names: string[];
  /** Characters that are not placeholders: a longer one is a more specific match. */
  literal: number;
}

const textsOf = (message: CatalogMessage): string[] =>
  typeof message === 'string'
    ? [message]
    : (Object.values(message).filter((t) => typeof t === 'string') as string[]);

/** Every English message of one skill: exact text → key, and the ones with slots as patterns. */
function catalogIndex(skillId: string) {
  const prefix = `skills.${skillId}.`;
  const exact = new Map<string, string>();
  const patterns: Pattern[] = [];
  for (const [key, message] of catalogMessages('en')) {
    if (!key.startsWith(prefix)) continue;
    for (const text of textsOf(message)) {
      const clean = norm(text);
      if (!clean) continue;
      if (!/\{\w+\}/.test(clean)) {
        if (!exact.has(clean)) exact.set(clean, key);
        continue;
      }
      const names: string[] = [];
      const source = clean
        .split(/(\{\w+\})/)
        .map((part) => {
          const slot = part.match(/^\{(\w+)\}$/);
          if (!slot) return escape(part);
          names.push(slot[1]);
          return '(.+?)';
        })
        .join('');
      const literal = clean.replace(/\{\w+\}/g, '').replace(/\s/g, '').length;
      if (literal >= 3)
        patterns.push({
          key,
          regex: new RegExp(`^${source}$`),
          names,
          literal,
        });
    }
  }
  patterns.sort((a, b) => b.literal - a.literal);
  return { exact, patterns };
}

/** "10" and "1,000" come back as numbers, so the other language formats them its own way. */
const asValue = (raw: string): string | number => {
  const digits = raw.replace(/,/g, '');
  return /^-?\d+(\.\d+)?$/.test(digits) ? Number(digits) : raw;
};

/** The English lines a skill declares, with the reaction group each belongs to. */
function declaredEnglish(skillId: string): { text: string; group?: string }[] {
  const d = declaredFor(skillId);
  const out: { text: string; group?: string }[] = [];
  for (const text of [...(d.prompts ?? []), ...(d.phrases ?? [])])
    out.push({ text });
  for (const [group, g] of Object.entries(d.groups ?? {}))
    for (const text of g.phrases ?? []) out.push({ text, group });
  for (const t of d.templates ?? []) {
    // A bare template is filled from the skill's own subjects at record time; only
    // the object form says which values it takes.
    if (typeof t === 'string' || !t.values) continue;
    for (const value of t.values)
      out.push({ text: t.text.replace(/\{value\}/g, String(value)) });
  }
  return out;
}

export interface DeclaredResult {
  lines: VoiceLine[];
  /** Declared English with no catalog message — translate these first. */
  untranslated: string[];
}

export function declaredVoiceLines(
  skillId: string,
  lang: string,
): DeclaredResult {
  if (lang === BASE_LANGUAGE)
    return {
      lines: declaredEnglish(skillId).map((line) => ({
        ...line,
        base: line.text,
      })),
      untranslated: [],
    };
  const { exact, patterns } = catalogIndex(skillId);
  const lines: VoiceLine[] = [];
  const untranslated: string[] = [];
  const seen = new Set<string>();

  for (const { text: raw, group } of declaredEnglish(skillId)) {
    const base = norm(raw);
    if (!base || seen.has(base)) continue;
    seen.add(base);

    // The exact message first, then patterns, most specific first — and the first
    // one that has wording of its own in `lang`. The same English can live under
    // two keys (a lesson's intro and the activity's prompt) and only one may be
    // translated.
    const candidates: { key: string; vars?: TranslateVars }[] = [];
    const exactKey = exact.get(base);
    if (exactKey) candidates.push({ key: exactKey });
    for (const p of patterns) {
      const m = base.match(p.regex);
      if (m)
        candidates.push({
          key: p.key,
          vars: Object.fromEntries(
            p.names.map((name, i) => [name, asValue(m[i + 1])]),
          ),
        });
    }
    let text = '';
    for (const c of candidates) {
      const said = norm(translate(c.key, c.vars, lang));
      // Same as the English, or a slot left unfilled: no wording of its own here.
      if (said && said !== base && !/\{\w+\}/.test(said)) {
        text = said;
        break;
      }
    }
    if (!text) {
      // A sentence no message holds is an old recording the skill no longer says
      // (its wording moved on) — nothing to translate. A reaction has no message
      // of its own unless the catalog gives it one under `reactions.*`.
      if (candidates.length || group) untranslated.push(base);
      continue;
    }
    lines.push({ text, base, ...(group ? { group } : {}) });
  }
  return { lines, untranslated };
}
