/**
 * AI drafts of words and sentences for a stop, for a reader to check: Koda
 * has few ready-made materials for a language like Khmer, so the Studio asks
 * AI for short everyday words that use only the letters taught so far. Every
 * suggestion arrives with its OK off; nothing reaches a child until a reader
 * turns it on. Billed, so it runs only when the owner presses the button.
 */

import { translate } from "../../lib/i18n";
import { tutorHeaders } from "../../lib/tutorApi";
import type { Help, PathSentence, PathWord } from "../content";

const LETTER = /\p{L}/gu;

/** Every letter of `text` (any script, any case) is among the letters of the taught symbols. Marks, spaces and punctuation are free. */
export function usesOnly(text: string, taught: readonly string[]): boolean {
  const known = new Set(taught.join("").toLocaleLowerCase().match(LETTER) ?? []);
  return (text.toLocaleLowerCase().match(LETTER) ?? []).every((ch) => known.has(ch));
}

export interface SuggestInput {
  /** The course's language. */
  language: string;
  /** Its help languages: each suggestion carries a meaning in each. */
  help: readonly string[];
  /** The symbols taught up to this stop. */
  taught: readonly string[];
  /** Words or sentences the stop already has. */
  have: readonly string[];
  count: number;
}

type Item = { text: string; help: Help };
export type SuggestedWord = PathWord & { ok: boolean };
export type SuggestedSentence = PathSentence & { ok: boolean };

async function ask(kind: "words" | "sentences", input: SuggestInput): Promise<Item[]> {
  const res = await fetch("/api/path/suggest", { method: "POST", headers: await tutorHeaders(), body: JSON.stringify({ kind, ...input }) });
  const body = (await res.json().catch(() => null)) as { items?: Item[]; error?: { message?: string } } | null;
  if (!res.ok || !Array.isArray(body?.items)) throw new Error(body?.error?.message ?? translate("khmerPathStudio.suggest.failed"));
  return body.items.filter((x) => typeof x?.text === "string" && x.text.trim()).map((x) => ({ text: x.text.trim(), help: x.help ?? {} }));
}

/** Words for the stop: only taught letters, none it already has, each with its OK off. */
export function suggest(kind: "words", input: SuggestInput): Promise<SuggestedWord[]>;
/** Sentences for the stop, none it already has, each with its OK off (a reader checks the letters too). */
export function suggest(kind: "sentences", input: SuggestInput): Promise<SuggestedSentence[]>;
export async function suggest(kind: "words" | "sentences", input: SuggestInput): Promise<SuggestedWord[] | SuggestedSentence[]> {
  const have = new Set(input.have.map((h) => h.trim()));
  const fresh = (await ask(kind, input)).filter((x, i, all) => !have.has(x.text) && all.findIndex((y) => y.text === x.text) === i);
  if (kind === "words") {
    const words = fresh.filter((x) => usesOnly(x.text, input.taught)).map((x) => ({ text: x.text, help: x.help, picture: null, tiles: [], ok: false }));
    if (!words.length) throw new Error(translate("khmerPathStudio.suggest.none"));
    return words;
  }
  if (!fresh.length) throw new Error(translate("khmerPathStudio.suggest.none"));
  return fresh.map((x) => ({ text: x.text, help: x.help, question: "", choices: [], answer: "", ok: false }));
}
