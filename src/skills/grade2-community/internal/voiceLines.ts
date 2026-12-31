import { translate } from '../../../lib/i18n';
import type { VoiceLine } from '../../types';
import lessons from '../lessons.json';

export const cues = [
  'watch',
  'turn',
  'praise',
  'retry',
  'order',
  'all',
  'one',
  'repair',
  'every',
  'left',
  'step',
  'fix',
  'nextRoute',
  'routeTip',
  'pairTip',
  'tools',
  'notes',
];
export function voiceLines(lang = 'en'): VoiceLine[] {
  const lines = new Map<string, VoiceLine>();
  function add(key: string, label: string) {
    const path = 'skills.grade2-community.' + key;
    const text = translate(path, undefined, lang);
    lines.set(text, { text, base: translate(path, undefined, 'en'), label });
  }
  for (const key of cues) add(key, 'Atlas');
  for (const lesson of lessons.lessons) {
    add('lessons.' + lesson.id + '.audioPrompt', lesson.id);
    if (!lesson.params.question.practice) add('lessons.' + lesson.id + '.kidTip', lesson.id);
  }
  return [...lines.values()];
}
