import { registerSkillVoice } from '../../lib/voiceClips';
import { describeSkill } from '../describe';
import type { Skill } from '../types';
import { Community, worksheet } from './Board';
import manifest from './manifest.json';
import lessons from './lessons.json';
import voice from './voice.json';
import lines from './lines.json';
import english from './locales/en.json';
import { skillLines } from '../kit/i18n';
import { currentLanguage, translate } from '../../lib/i18n';
import audio from './audio/manifest.json';

const info = describeSkill(manifest, lessons);
registerSkillVoice(
  audio,
  import.meta.glob<string>('./audio/**/*.m4a', { query: '?url', import: 'default', eager: true }),
  voice.groups,
  manifest.id,
);

const line = skillLines('kindergarten-community');
const ui = Object.entries(english).flatMap(([key, text]) => (typeof text === 'string' ? [[text, key]] : []));
/** Koda's own words are in the catalog by name; everything else by its English. */
const spoken = (text: string, lang: string) => {
  const key = ui.find(([said]) => said === text)?.[1];
  return key ? translate(`skills.kindergarten-community.${key}`, undefined, lang) : line(text, lang);
};

const activity = (id: string, name: string, mode: string) => ({
  id,
  name,
  defaultParams: { mode, questionsPerRound: 3 },
  component: Community,
  worksheet,
});

export const skill: Skill = {
  ...info,
  voiceLines: (lang = currentLanguage()) => lines.map((text) => ({ text: spoken(text, lang), base: text })),
  activities: {
    explore: activity('explore', 'Picture questions', 'helpers'),
    match: activity('match', 'Move and match', 'tools'),
    map: activity('map', 'Picture map', 'key'),
    order: activity('order', 'Put in order', 'days'),
  },
};
