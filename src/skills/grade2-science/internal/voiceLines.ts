import { translate } from '../../../lib/i18n';
import type { VoiceLine } from '../../types';
import lessons from '../lessons.json';

export const cues = [
  'watch',
  'turn',
  'praise',
  'retry',
  'guess',
  'again',
  'bridge',
  'compare',
  'both',
  'drip',
  'transfer',
  'predict',
  'predictWater',
  'fix',
  'proof',
  'fair',
  'order',
  'gap',
  'choose',
  'mix',
];
export function voiceLines(lang = 'en'): VoiceLine[] {
  const lines = new Map<string, VoiceLine>();
  function add(key: string, label: string) {
    const path = 'skills.grade2-science.' + key;
    const text = translate(path, undefined, lang);
    lines.set(text, { text, base: translate(path, undefined, 'en'), label });
  }
  for (const key of cues) add(key, 'Lab');
  for (const lesson of lessons.lessons) {
    add('lessons.' + lesson.id + '.audioPrompt', lesson.id);
    if (!lesson.params.question.practice) add('lessons.' + lesson.id + '.kidTip', lesson.id);
  }
  return [...lines.values()];
}
