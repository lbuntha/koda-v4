import type { VoiceLine } from '../../types';
import { translate } from '../../../lib/i18n';
import en from '../locales/en.json';

// Never put a passage, a spelling target, a child's writing or an answer in the recording queue.
export function voiceLines(): VoiceLine[] {
  const lines = ['watch', 'yourTurn'].map((key) => translate('board.' + key, undefined, 'en'));
  for (const group of [en.ask, en.review, en.teach, en.how, en.praise]) lines.push(...Object.values(group));
  return [...new Set(lines)].map((text) => ({ text, base: text }));
}
