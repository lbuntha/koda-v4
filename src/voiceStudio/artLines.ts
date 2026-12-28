import { BASE_LANGUAGE, translate } from '../lib/i18n';
import { PICTURES, wordIn } from '../trace/art/pictures';
import { IDEAS, mix, primaries } from '../trace/art/projects';
import { PALETTE } from '../trace/paint/palette';
import type { VoiceLine } from '../skills/types';

// Use the same phrases as the player. Studio stores approved clips by language and text.
export function artVoiceLines(lang: string): (VoiceLine & { label: string })[] {
  const lines: (VoiceLine & { label: string })[] = [];
  function add(label: string, phrase: (language: string) => string) {
    lines.push({ label: translate('artFlow.' + label), text: phrase(lang), base: phrase(BASE_LANGUAGE) });
  }
  // The shared lines first: with these recorded, every picture can speak.
  for (const key of ['sayRound', 'sayThree', 'sayFour', 'sayShape']) add('title', l => translate('artFlow.' + key, undefined, l));
  for (const picture of PICTURES) for (const part of picture.parts) {
    lines.push({ label: picture.title.en, text: wordIn(part.say, lang), base: part.say.en });
  }
  for (const key of ['retry', 'freeHint', 'paintHint', 'finished', 'followHint', 'practiceHint', 'dotsHint', 'lookHint', 'almost', 'partDone', 'mixHint']) {
    add('title', l => translate('artFlow.' + key, undefined, l));
  }
  for (let i = 1; i <= IDEAS; i++) add('free', l => translate('artFlow.idea' + i, undefined, l));
  const color = (id: string, l: string) => translate('paint.color.' + id, undefined, l);
  for (const { id } of PALETTE) {
    add('paintNow', l => color(id, l));
    add('paintNow', l => translate('paint.colourThis', { color: color(id, l) }, l));
  }
  add('paintNow', l => translate('paint.colourThis', { color: translate('paint.thisColour', undefined, l) }, l));
  for (const a of primaries) for (const b of primaries) {
    if (a !== b) add('mix', l => translate('artFlow.recipe', {
      a: color(a, l), b: color(b, l), color: color(mix(a, b), l),
    }, l));
  }
  return lines;
}
