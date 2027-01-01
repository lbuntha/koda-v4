import { translate } from '../../../lib/i18n';
import { dirs, stages } from './rules';
export function voiceLines(lang: string) {
  const keys = [
    'follow',
    'edit',
    'watch',
    ...dirs,
    ...Array.from({ length: stages }, (_, i) => ['goal.' + i, 'hint.' + i]).flat(),
  ];
  return keys.map((k) => ({
    base: translate('skills.duck-trail.' + k, undefined, 'en'),
    text: translate('skills.duck-trail.' + k, undefined, lang),
  }));
}
