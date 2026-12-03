/**
 * What the Publish step asks the editor to look at, without stopping them:
 * words or sentences that use letters the child has not been taught yet, and
 * ones long for a beginner. The server's checks are what block publishing
 * (server/app/path_checks.py); these are a second look, in the editor's hands.
 */

import type { StopDraft } from "../content";
import { usesOnly } from "./aiSuggest";

/** Longer than this many letters (grapheme clusters) is long for a word a beginner reads. */
export const LONG_WORD = 12;
/** Longer than this many letters is long for a beginner's sentence (Khmer has no spaces to count words by). */
export const LONG_SENTENCE = 60;

export type PublishWarning = { kind: "newLetters" | "longWord" | "longSentence"; text: string };

const length = (text: string) => [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].length;

/** The warnings for a stop, given the symbols taught up to and including it (empty: not checked). */
export function publishWarnings(draft: StopDraft, taught: readonly string[]): PublishWarning[] {
  const out: PublishWarning[] = [];
  const words = [...(draft.meet?.word ? [draft.meet.word] : []), ...draft.words, ...draft.build].map((w) => w.text).filter(Boolean);
  const sentences = draft.sentences.map((s) => s.text).filter(Boolean);
  for (const text of [...new Set([...words, ...sentences])]) {
    if (taught.length && !usesOnly(text, taught)) out.push({ kind: "newLetters", text });
  }
  for (const text of new Set(words)) if (length(text) > LONG_WORD) out.push({ kind: "longWord", text });
  for (const text of new Set(sentences)) if (length(text) > LONG_SENTENCE) out.push({ kind: "longSentence", text });
  return out;
}
