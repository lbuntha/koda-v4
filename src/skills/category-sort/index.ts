import { describeSkill } from '../describe';
import type { Skill } from '../types';
import manifest from './manifest.json';
import lessons from './lessons.json';
import { Sort } from './activities/Sort';
import { voiceLines } from './internal/voiceLines';
import { registerSkillVoice } from '../../lib/voiceClips';
import audio from './audio/manifest.json';
import voice from './voice.json';
import { sheet } from './activities/sheet';
registerSkillVoice(
  audio,
  import.meta.glob<string>('./audio/**/*.{wav,mp3,m4a,ogg}', {
    query: '?url',
    import: 'default',
    eager: true,
  }),
  voice.groups,
  manifest.id,
);

export const skill: Skill = {
  ...describeSkill(manifest, lessons),
  voiceLines,
  activities: {
    board: {
      id: 'board',
      name: 'Category Sort',
      defaultParams: { stage: 0 },
      component: Sort,
      worksheet: sheet,
    },
  },
};
