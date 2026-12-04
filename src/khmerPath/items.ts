/**
 * One item shape for every language course: a word or sentence is its `text`
 * plus help per learner language. The first Khmer Path stored English as the
 * base (`km`, `en`, `say`, and on the meeting `symbol`, `name`, `hint`); content
 * in that shape can still be on a phone (the offline cache) or come from an
 * older server, so everything read goes through `normalizeContent` or
 * `normalizeDraft`. The server's twin is server/app/path_items.py.
 */
import { normalizeKhmer, spellingUnits } from "../library/data/khmer";
import type { Help, HelpText, PathMeet, PathSentence, PathWord, StopContent, StopDraft } from "./content";

type Raw = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : "");
const isObj = (v: unknown): v is Raw => typeof v === "object" && v !== null && !Array.isArray(v);

/** The help an item carries, with the old English fields folded into `en`. */
function helpFrom(raw: Raw, old: { meaning?: unknown; sayAs?: unknown; hint?: unknown }): Help {
  const help: Help = {};
  if (isObj(raw.help)) for (const [lang, h] of Object.entries(raw.help)) if (isObj(h)) help[lang] = { ...(h as HelpText) };
  const extra: HelpText = {};
  if (str(old.meaning)) extra.meaning = str(old.meaning);
  if (str(old.sayAs)) extra.sayAs = str(old.sayAs);
  if (str(old.hint)) extra.hint = str(old.hint);
  if (Object.keys(extra).length) help.en = { ...extra, ...help.en };
  for (const lang of Object.keys(help)) if (!Object.keys(help[lang]).length) delete help[lang];
  return help;
}

/** Old fields that the server still sends beside the new ones, for older apps. */
const OLD_ITEM_KEYS = new Set(["km", "en", "say"]);

function item<T extends PathWord | PathSentence>(raw: unknown): T {
  const r = isObj(raw) ? raw : {};
  const rest = Object.fromEntries(Object.entries(r).filter(([k]) => !OLD_ITEM_KEYS.has(k) && k !== "text" && k !== "help"));
  const isNew = "text" in r;
  return { text: str(r.text) || str(r.km), help: helpFrom(r, isNew ? {} : { meaning: r.en, sayAs: r.say }), ...rest } as T;
}

function meetFrom(raw: unknown): (PathMeet & { ok?: boolean }) | null {
  if (!isObj(raw)) return null;
  const isNew = "help" in raw;
  const rest = Object.fromEntries(Object.entries(raw).filter(([k]) => !["symbol", "name", "hint", "help", "word", "more"].includes(k)));
  const more = Array.isArray(raw.more) ? raw.more.filter(isObj).map((w) => item<PathWord>(w)) : [];
  return { ...rest, help: helpFrom(raw, isNew ? {} : { sayAs: raw.name, hint: raw.hint }), word: isObj(raw.word) ? item<PathWord>(raw.word) : null, ...(more.length ? { more } : {}) };
}

function common(raw: unknown) {
  const r = isObj(raw) ? raw : {};
  const meetRaw = isObj(r.meet) ? r.meet : null;
  const symbol = str(r.symbol) || str(meetRaw?.symbol);
  const list = (k: string) => (Array.isArray(r[k]) ? (r[k] as unknown[]) : []);
  return {
    r,
    head: {
      ...(isObj(r.title) ? { title: r.title as Record<string, string> } : {}),
      ...(symbol ? { symbol } : {}),
      ...(str(r.kind) ? { kind: str(r.kind) } : {}),
    },
    meet: meetRaw ? meetFrom(meetRaw) : r.meet === null ? null : undefined,
    words: list("words").map((w) => item<PathWord>(w)),
    sentences: list("sentences").map((x) => item<PathSentence>(x)),
    build: list("build").map((w) => item<PathWord>(w)),
    sounds: list("sounds").filter((x): x is string => typeof x === "string"),
  };
}

export function normalizeContent(raw: unknown): StopContent {
  const { r, head, meet, words, sentences, build, sounds } = common(raw);
  const out: StopContent & Raw = { ...r, ...head, sounds, words, sentences, build };
  if (meet !== undefined) out.meet = meet;
  else delete out.meet;
  return out;
}

export function normalizeDraft(raw: unknown): StopDraft {
  const { r, head, meet, words, sentences, build, sounds } = common(raw);
  const out = { ...r, ...head, sounds, soundsOk: Boolean(r.soundsOk), note: str(r.note), words, sentences, build } as StopDraft & Raw;
  if (meet !== undefined) out.meet = meet as StopDraft["meet"];
  else delete out.meet;
  return out;
}

/** An item's help in one language, as plain strings (empty when there is none). */
export function helpOf(thing: { help?: Help } | null | undefined, lang: string): { meaning: string; sayAs: string; hint: string } {
  const h = thing?.help?.[lang] ?? {};
  return { meaning: h.meaning ?? "", sayAs: h.sayAs ?? "", hint: h.hint ?? "" };
}

/** How a course splits words into tiles (Language Studio course settings). */
export type TileRule = "khmer" | "letters" | "typed";

/**
 * A word's tiles. "letters": one per letter, except a course's letter teams (sh, igh), which stay one
 * tile, the longest team first ("light" → l·igh·t). A team matches whatever its case ("Ship" → Sh·i·p).
 */
export function splitTiles(text: string, rule: TileRule, teams: readonly string[] = []): string[] {
  if (rule === "typed") return [];
  if (rule === "khmer") return spellingUnits(normalizeKhmer(text));
  const seg = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const letters = [...seg.segment(text)].map((s) => s.segment);
  const byLength = teams
    .map((t) => [...seg.segment(t.toLocaleLowerCase())].map((s) => s.segment))
    .filter((t) => t.length > 1)
    .sort((a, b) => b.length - a.length);
  const out: string[] = [];
  for (let i = 0; i < letters.length; ) {
    const team = byLength.find((t) => t.every((ch, j) => letters[i + j]?.toLocaleLowerCase() === ch));
    const n = team ? team.length : 1;
    const tile = letters.slice(i, i + n).join("");
    if (tile.trim()) out.push(tile);
    i += n;
  }
  return out;
}
