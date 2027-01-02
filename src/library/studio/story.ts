import { baseOf } from "../draft";
import { withPageBreak } from "../bookLayout";
import type { Sentence } from "../data/passage";
import type { Draft } from "./questions/shared";

/** Changing the sentences of a book without losing what hangs on the ones that stay. */

const same = (s: string) => s.replace(/[\s\u200B]+/gu, "");

function parse(draft: Draft, text: string): Sentence[] {
  return baseOf({ id: draft.id, title: draft.title, language: draft.language, band: draft.band, category: "", text }).sentences;
}

/** Ids no other sentence uses, so a question never comes to point at a different line. */
function named(taken: Iterable<string>, fresh: Sentence[]): Sentence[] {
  const used = new Set(taken);
  let n = 1;
  return fresh.map((s) => {
    while (used.has(`s${n}`)) n++;
    used.add(`s${n}`);
    return { ...s, id: `s${n}` };
  });
}

/** The whole story as new text. Lines that did not change keep their recording, page and picture. */
export function withStory(draft: Draft, text: string): { draft: Draft; added: number; removed: number } {
  const left = [...draft.sentences];
  const keep = (say: string) => {
    const i = left.findIndex((s) => same(s.text) === same(say));
    return i < 0 ? null : left.splice(i, 1)[0];
  };
  const sentences = text.split(/\n+/u).map((l) => l.trim()).filter(Boolean).flatMap((line): Array<Sentence | { fresh: Sentence }> => {
    const whole = keep(line);
    return whole ? [whole] : parse(draft, line).map((s) => keep(s.text) ?? { fresh: s });
  });
  const fresh = named(draft.sentences.map((s) => s.id), sentences.flatMap((s) => ("fresh" in s ? [s.fresh] : [])));
  let i = 0;
  return { draft: { ...draft, sentences: sentences.map((s) => ("fresh" in s ? fresh[i++] : s)) }, added: fresh.length, removed: left.length };
}

/** New lines after `after` (or at the end), on that page or on a new one. The pages around them stay as they are. */
export function withLines(draft: Draft, after: string | null, text: string, newPage: boolean): Draft {
  const fresh = named(draft.sentences.map((s) => s.id), parse(draft, text));
  if (!fresh.length) return draft;
  const at = after === null ? draft.sentences.length : draft.sentences.findIndex((s) => s.id === after) + 1;
  const next = draft.sentences[at]?.id;
  let out: Draft = { ...draft, sentences: [...draft.sentences.slice(0, at), ...fresh, ...draft.sentences.slice(at)] };
  fresh.forEach((s, i) => { out = withPageBreak(out, s.id, newPage && i === 0); });
  return next ? withPageBreak(out, next, true) : out;
}

/** The book without these lines; the line after them still starts its page. */
export function withoutLines(draft: Draft, ids: readonly string[], keepPageStart?: string): Draft {
  const out = { ...draft, sentences: draft.sentences.filter((s) => !ids.includes(s.id)) };
  return keepPageStart ? withPageBreak(out, keepPageStart, true) : out;
}
