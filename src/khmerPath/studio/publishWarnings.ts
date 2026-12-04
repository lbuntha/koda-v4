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

export type PublishWarning = { kind: "newLetters" | "longWord" | "longSentence" | "noMeaning"; text: string };

const length = (text: string) => [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].length;

/**
 * The warnings for a stop, given the symbols taught up to and including it (empty: not checked), and
 * the help language whose missing meanings only warn (Khmer's course: the server blocks them elsewhere).
 */
export function publishWarnings(draft: StopDraft, taught: readonly string[], meaningIn: string | null = null): PublishWarning[] {
  const out: PublishWarning[] = [];
  if (meaningIn) {
    const all = [...(draft.meet?.word ? [draft.meet.word] : []), ...(draft.meet?.more ?? []), ...draft.words, ...draft.build];
    for (const w of all) if (w.text && !w.help[meaningIn]?.meaning?.trim()) out.push({ kind: "noMeaning", text: w.text });
  }
  const words = [...(draft.meet?.word ? [draft.meet.word] : []), ...(draft.meet?.more ?? []), ...draft.words, ...draft.build].map((w) => w.text).filter(Boolean);
  const sentences = draft.sentences.map((s) => s.text).filter(Boolean);
  for (const text of [...new Set([...words, ...sentences])]) {
    if (taught.length && !usesOnly(text, taught)) out.push({ kind: "newLetters", text });
  }
  for (const text of new Set(words)) if (length(text) > LONG_WORD) out.push({ kind: "longWord", text });
  for (const text of new Set(sentences)) if (length(text) > LONG_SENTENCE) out.push({ kind: "longSentence", text });
  return out;
}
