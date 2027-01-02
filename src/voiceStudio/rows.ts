import { BASE_LANGUAGE } from '../lib/i18n';
import { messageTexts } from '../lib/i18n/edit';
import type { LineStatus, StudioLine } from './lines';
import type { CommonKind } from './shared';
import { currentMessage, WordingIndex, type Wording } from './wording';

/**
 * A row of the list: one sentence to correct, with the recording or recordings
 * made of it. "What is 2 plus 3?" and its fifty-five sisters are one sentence
 * with slots, so they are one row; each still has its own recording.
 */
export interface StudioRow {
  id: string;
  /** The sentence as shown in the list: with its slots when it has versions. */
  text: string;
  base: string;
  lines: StudioLine[];
  /** The message behind it; more than one when a line is several sentences said in a row. */
  wordings: Wording[];
  status: LineStatus;
  stale: boolean;
  skills?: string[];
  kind?: CommonKind;
}

const words = (lang: string, key: string) => {
  const texts = messageTexts(currentMessage(lang, key));
  return texts[texts.length - 1] ?? '';
};
/** A message's words in one language, as the editor shows them. */
export const wordsOf = words;

export function buildRows(
  lines: readonly StudioLine[],
  lang: string,
  index: WordingIndex | null,
): StudioRow[] {
  const groups = new Map<string, { lines: StudioLine[]; wordings: Wording[] }>();
  for (const line of lines) {
    const found = index?.find(line.text, line.base);
    const wordings = found ? [found] : (index?.parts(line.text) ?? []);
    // Same message, other numbers: another version of the same row.
    const id =
      found?.vars && !line.group && line.source !== 'saved'
        ? `${line.owner ?? ''}|${found.key}`
        : `${line.owner ?? ''}|${line.group ?? ''}|${line.text}`;
    const group = groups.get(id);
    if (group) group.lines.push(line);
    else groups.set(id, { lines: [line], wordings });
  }
  return [...groups].map(([id, { lines: own, wordings }]) => {
    const many = own.length > 1;
    return {
      id,
      text: many ? words(lang, wordings[0].key) : own[0].text,
      base: many ? words(BASE_LANGUAGE, wordings[0].key) : own[0].base,
      lines: own,
      wordings,
      status: own.some((l) => l.status === 'missing')
        ? 'missing'
        : own.some((l) => l.status === 'draft')
          ? 'draft'
          : 'approved',
      stale: own.some((l) => l.stale || l.changed),
      skills: own[0].skills,
      kind: (own[0] as { kind?: CommonKind }).kind,
    };
  });
}
