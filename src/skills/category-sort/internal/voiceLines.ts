import { translate } from '../../../lib/i18n';
import { groups } from './rules';
export function voiceLines(lang: string) {
  return [
    'sort',
    'linked',
    'plan',
    'closed',
    'opened',
    'ribbon',
    'hint',
    'pick',
    'bottom',
    'pair',
    'choose',
    'follow',
    'wrong',
    'mixed',
    'stack',
    'nice',
    'full',
    'again',
    'done',
    'correct',
    ...Object.keys(groups),
    ...Object.values(groups).flat(),
  ].map((key) => {
    const path = 'skills.category-sort.' + key;
    return { base: translate(path, undefined, 'en'), text: translate(path, undefined, lang) };
  });
}
