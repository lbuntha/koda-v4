import { registerSkillVoice } from '../../lib/voiceClips';
import { describeSkill } from '../describe';
import type { Skill } from '../types';
import { English, worksheet } from './English';
import manifest from './manifest.json';
import lessons from './lessons.json';
import voice from './voice.json';
import lines from './lines.json';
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
  component: English,
  worksheet,
  defaultParams: { mode, questionsPerRound: 3 },
});
export const skill: Skill = {
  ...info,
  // English in every language, so its lines are kept apart from `voice.json`, which is matched to Khmer.
  voiceLines: () => lines.map((text) => ({ text, base: text })),
  activities: {
    choose: activity('choose', 'Look, listen and choose', 'names'),
    build: activity('build', 'Build with tiles', 'spell'),
    count: activity('count', 'Clap and count', 'syllables'),
    place: activity('place', 'Do what it says', 'doit'),
  },
};
