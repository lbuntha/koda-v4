import { registerSkillVoice } from '../../lib/voiceClips';
import { describeSkill } from '../describe';
import type { Skill } from '../types';
import { Science, worksheet } from './Science';
import manifest from './manifest.json';
import lessons from './lessons.json';
import voice from './voice.json';
import lines from './lines.json';
import { voiceLines } from './questions';
import { BASE_LANGUAGE, currentLanguage } from '../../lib/i18n';
import audio from './audio/manifest.json';

const info = describeSkill(manifest, lessons);
registerSkillVoice(
  audio,
  import.meta.glob<string>('./audio/**/*.m4a', { query: '?url', import: 'default', eager: true }),
  voice.groups,
  manifest.id,
);
const activity = (id: string, name: string, mode: string) => ({
  id,
  name,
  component: Science,
  worksheet,
  defaultParams: { mode, questionsPerRound: 3 },
});
export const skill: Skill = {
  ...info,
  // English is recorded as whole sentences; another language as short lines, joined as they are said.
  voiceLines: (lang = currentLanguage()) =>
    lang === BASE_LANGUAGE ? lines.map((text) => ({ text, base: text })) : voiceLines(lang),
  activities: {
    explore: activity('explore', 'Look and choose', 'texture'),
    match: activity('match', 'Move and match', 'material'),
    experiment: activity('experiment', 'Predict and try', 'cover'),
  },
};
