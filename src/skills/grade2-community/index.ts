import { registerSkillVoice } from '../../lib/voiceClips';
import { describeSkill } from '../describe';
import type { Skill } from '../types';
import { Atlas, worksheet } from './Atlas';
import { voiceLines } from './internal/voiceLines';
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
    atlas: {
      id: 'atlas',
      name: 'World workshop',
      component: Atlas,
      worksheet,
      defaultParams: { mode: 'c01-03', questionsPerRound: 5 },
    },
  },
};
