import type { VoiceLine } from "../../types";
import { ACTIONS, ALPHABET, BLENDS, BOOK, CLAPS, COLOURS, COUNTED, DESCRIBED, ENDS, FEELINGS, LOOKALIKES, NUMBERS, OPPOSITES, PAIRS, POOLS, PRETEND, REAL, RHYMES, SENTENCES, SHORT, SIGHT, STARTS, START_PAIRS } from "./words";
import { tWords } from "./i18n";

/**
 * Every sentence Koda can say here, for the owner to record: whole sentences,
 * one clip each. English in every language, because English is the lesson.
 */
export function wordVoiceLines(): VoiceLine[] {
  const thing = (key: string, all: Iterable<string>, group = "things") => [...new Set(all)].map((w) => tWords(key, { thing: tWords(`${group}.${w}`) }));
  const word = (key: string, all: readonly string[]) => all.map((w) => tWords(key, { word: tWords(`written.${w}`) }));
  const lines = [
    ...["watch", "yourTurn", "tap.yes", "sort.yes"].map((key) => tWords(key)),
    ...thing("find", [...Object.values(POOLS).flat(), ...COUNTED]), ...thing("find", COUNTED, "plural"), ...word("saysColour", COLOURS), ...word("saysNumber", NUMBERS), ...thing("goesWith", PAIRS.flat()),
    ...ACTIONS.map((a) => tWords(`who.${a}`)), ...Object.keys(DESCRIBED).map((d) => tWords(`something.${d}`)), ...word("opposite", OPPOSITES.flat().map(([w]) => w)), ...word("feels", FEELINGS),
    ...thing("rhyme", RHYMES.flat()), tWords("rhymeOdd"), ...thing("claps", Object.values(CLAPS).flat()), ...BLENDS.map((w) => tWords(`blends.${w}`)),
    ...thing("startsLike", START_PAIRS.flatMap((l) => STARTS[l])), ...thing("endsLike", Object.values(ENDS).flat()), tWords("sort.claps"), tWords("sort.first"),
    ...[...new Set([...ALPHABET, ...ALPHABET.map((l) => l.toUpperCase()), ...LOOKALIKES.flat()])].map((l) => tWords("findLetter", { letter: tWords(`letters.${l}`) })), tWords("smallOne"),
    ...thing("startsWith", Object.values(STARTS).flat()), ...thing("missing", Object.values(SHORT).flat()), tWords("read"), tWords("sameWord"), ...word("findWord", SIGHT.flat()),
    ...SENTENCES.map((_, i) => tWords(`sentences.${i}`)), ...BOOK.map((p) => tWords(`book.${p}`)), tWords("next"), tWords("sort.real"),
    // Said as each piece goes into its box.
    ...[...new Set([...CLAPS[1], ...CLAPS[2], ...Object.values(STARTS).flat(), ...REAL, ...PRETEND])].map((w) => tWords(`things.${w}`)),
  ];
  return [...new Set(lines)].map((text) => ({ text, base: text }));
}
