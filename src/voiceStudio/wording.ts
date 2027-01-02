import {
  BASE_LANGUAGE,
  catalogMessages,
  overrideMessages,
  translate,
  type CatalogMessage,
  type TranslateVars,
} from '../lib/i18n';
import { messageTexts } from '../lib/i18n/edit';

/**
 * Which sentence of the catalog a spoken line comes from.
 *
 * Voice Studio lists lines as the app says them ("តើ 2 បូក 3 ស្មើប៉ុន្មាន?"). Its
 * words are kept once, as a message with slots ("តើ {a} បូក {b} ស្មើប៉ុន្មាន?"), so
 * correcting the message corrects every line made from it. This finds that
 * message from the line, and only accepts one that says the line exactly, in
 * both languages: a wrong match would correct some other sentence.
 *
 * A longer explanation is several messages said one after another; those come
 * back as its parts, in order.
 */

export interface Wording {
  key: string;
  vars?: TranslateVars;
}

export const normText = (text: string) => text.trim().replace(/\s+/g, ' ');
const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A message as this language has it now: the correction, else what ships. */
export const currentMessage = (
  lang: string,
  key: string,
): CatalogMessage | undefined =>
  overrideMessages(lang).get(key) ?? catalogMessages(lang).get(key);

interface Pattern extends Wording {
  regex: RegExp;
  names: string[];
  literal: number;
}

/** "10" and "1,000" come back as numbers, so each language writes them its own way. */
const asValue = (raw: string): string | number => {
  const digits = raw.replace(/,/g, '');
  return /^-?\d+(\.\d+)?$/.test(digits) ? Number(digits) : raw;
};

/** "Find {count} dots." as a test for the line it makes, and its slots in order. */
function patternOf(text: string): { regex: RegExp; names: string[] } {
  const names: string[] = [];
  const source = text
    .split(/(\{\w+\})/)
    .map((part) => {
      const slot = part.match(/^\{(\w+)\}$/);
      if (!slot) return escape(part);
      names.push(slot[1]);
      return '(.+?)';
    })
    .join('');
  return { regex: new RegExp(`^${source}$`), names };
}

export class WordingIndex {
  private exact = new Map<string, string[]>();
  private patterns: Pattern[] = [];

  constructor(
    prefix: string,
    private lang: string,
    /** Where to look for a line this skill borrows: the whole catalog. */
    private shared?: WordingIndex,
  ) {
    for (const key of catalogMessages(BASE_LANGUAGE).keys()) {
      if (!key.startsWith(prefix)) continue;
      for (const text of messageTexts(currentMessage(lang, key))) {
        const clean = normText(text);
        if (!clean) continue;
        if (!/\{\w+\}/.test(clean)) {
          this.exact.set(clean, [...(this.exact.get(clean) ?? []), key]);
          continue;
        }
        const { regex, names } = patternOf(clean);
        const literal = clean.replace(/\{\w+\}|\s/g, '').length;
        if (literal >= 3)
          this.patterns.push({
            key,
            regex,
            names,
            literal,
          });
      }
    }
    this.patterns.sort((a, b) => b.literal - a.literal);
  }

  /** The one message that says this line, or undefined. */
  find(text: string, base: string): Wording | undefined {
    const line = normText(text);
    const english = normText(base);
    const exact = this.exact.get(line) ?? [];
    const same = exact.find(
      (key) =>
        !english ||
        messageTexts(catalogMessages(BASE_LANGUAGE).get(key)).some(
          (t) => normText(t) === english,
        ),
    );
    if (same) return { key: same };
    for (const p of this.patterns) {
      const m = line.match(p.regex);
      if (!m) continue;
      const vars = Object.fromEntries(
        p.names.map((name, i) => [name, asValue(m[i + 1])]),
      );
      if (normText(translate(p.key, vars, this.lang)) !== line) continue;
      // The slot may hold a word, said differently in each language ("the same {ball}").
      if (
        english &&
        !messageTexts(catalogMessages(BASE_LANGUAGE).get(p.key)).some((t) =>
          patternOf(normText(t)).regex.test(english),
        )
      )
        continue;
      return { key: p.key, vars };
    }
    return this.shared?.find(text, base);
  }

  /** The messages a longer line is made of, when every sentence of it is found. */
  parts(text: string): Wording[] {
    const pieces = normText(text)
      .split(/(?<=[។!?])\s+/)
      .filter(Boolean);
    if (pieces.length < 2) return [];
    const out: Wording[] = [];
    for (let i = 0; i < pieces.length; ) {
      let found: Wording | undefined;
      let n = pieces.length - i;
      if (i === 0) n = Math.min(n, pieces.length - 1);
      for (; n > 0 && !found; n--)
        found = this.find(pieces.slice(i, i + n).join(' '), '');
      if (!found) return [];
      out.push(found);
      i += n + 1;
    }
    return out;
  }
}

const same = (a: CatalogMessage | undefined, b: CatalogMessage | undefined) =>
  messageTexts(a).map(normText).join('|') ===
  messageTexts(b).map(normText).join('|');

/**
 * Every key to correct so that these skills all say the new words: a sentence
 * said in twelve skills is twelve messages. A skill that borrows the sentence
 * from elsewhere has no copy of its own, and then every copy is corrected.
 */
export function wordingKeys(
  wording: Wording,
  skills: readonly string[],
  lang: string,
): string[] {
  const english = catalogMessages(BASE_LANGUAGE);
  const copies = [...english.keys()].filter(
    (key) =>
      same(english.get(key), english.get(wording.key)) &&
      same(currentMessage(lang, key), currentMessage(lang, wording.key)),
  );
  const own = (id: string) =>
    copies.filter((key) => key.startsWith(`skills.${id}.`));
  if (!skills.length || skills.some((id) => !own(id).length)) return copies;
  // Said as a common sound too ("one" is a number word): that copy changes with them.
  const common =
    skills.length > 1 || wording.key.startsWith('voice.common.')
      ? copies.filter((key) => key.startsWith('voice.common.'))
      : [];
  return [...new Set([...skills.flatMap(own), ...common])];
}
