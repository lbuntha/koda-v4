/**
 * What the AI voice is asked to say for one piece in Sound names. Not the
 * library's "read this sentence from a story": a single letter read that way
 * comes out as a guess ("ta" for ត, "the end" for s). Shared by server.ts.
 */
export type SoundVoiceAsk = {
  /** The piece itself: ត, ា, s, sh. */
  piece: string;
  /** What is said: a Khmer consonant itself, another Khmer piece's classroom name, or what an editor wrote. */
  say: string;
  /** True when `say` is what an editor wrote for this piece. */
  written?: boolean;
  /** The course's language code (km, en, fr …). */
  language: string;
};

const CALM = "Warmly, slowly and clearly, once, to a young child. Say nothing else: no explanation, no translation, no other words.";

const languageName = (code: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
};

export function soundVoicePrompt({ piece, say, written = false, language }: SoundVoiceAsk): string {
  const lang = languageName(language);
  if (written) return `This is how a teacher says the ${lang} piece "${piece}". Say exactly this, as written. ${CALM}: ${say}`;
  if (language === "km") {
    return say === piece
      ? `This is the Khmer consonant ${piece}. Say its name as a Cambodian primary-school teacher does in the Khmer alphabet chant: the consonant with its own inherent vowel, one syllable, only in Khmer, never a romanised or English reading. ${CALM}: ${say}`
      : `This is the classroom name of a Khmer letter (${piece}). Say the name exactly as written, only in Khmer, as a Cambodian primary-school teacher names it. ${CALM}: ${say}`;
  }
  return say === piece
    ? `This is a ${lang} phonics piece, written "${piece}". Say only the sound it makes, as a teacher does in a phonics lesson, not the letter's name and not a word. ${CALM}: ${say}`
    : `This is what a teacher says for the ${lang} piece "${piece}". Say exactly this, as written. ${CALM}: ${say}`;
}
