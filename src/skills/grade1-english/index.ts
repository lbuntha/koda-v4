import { registerSkillVoice } from '../../lib/voiceClips';
import { describeSkill } from '../describe';
import type { Skill } from '../types';
import { English, worksheet } from './English';
import { voiceLines } from './questions';
import manifest from './manifest.json';
import lessons from './lessons.json';
import voice from './voice.json';
import audio from './audio/manifest.json';

const info = describeSkill(manifest, lessons);
registerSkillVoice(
  audio,
  import.meta.glob<string>('./audio/**/*.m4a', { query: '?url', import: 'default', eager: true }),
  voice.groups,
  manifest.id,
);
export const skill: Skill = {
  ...info,
  voiceLines,
  opensWithQuestion: true,
  activities: {
    tiles: {
      id: 'tiles',
      name: 'Build and read',
      component: English,
      worksheet,
      defaultParams: { mode: 'build', questionsPerRound: 3 },
    },
  },
};
