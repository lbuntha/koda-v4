import { registerSkillVoice } from '../../lib/voiceClips';
import { describeSkill } from '../describe';
import type { Skill } from '../types';
import { World, worksheet } from './World';
import { Explore, paper } from './Explorers';
import { inventory } from './activities';
import { voiceLines } from './questions';
import manifest from './manifest.json';
import lessons from './lessons.json';
import voice from './voice.json';
import audio from './audio/manifest.json';

const info = describeSkill(manifest, lessons);
registerSkillVoice(
  audio,
  import.meta.glob<string>('./audio/**/*.m4a', {
    query: '?url',
    import: 'default',
    eager: true,
  }),
  voice.groups,
  manifest.id,
);
export const skill: Skill = {
  ...info,
  voiceLines: (lang) => [...voiceLines(lang), ...inventory(lang)],
  opensWithQuestion: true,
  activities: {
    explore: {
      id: 'explore',
      name: 'World Explorers',
      component: Explore,
      worksheet: paper,
      defaultParams: { topic: 'c02-01', questionsPerRound: 3 },
    },
    map: {
      id: 'map',
      name: 'Garden Maps',
      component: World,
      worksheet,
      defaultParams: { mode: 'above', questionsPerRound: 3 },
    },
  },
};
