import { registerSkillVoice } from '../../lib/voiceClips';
import { describeSkill } from '../describe';
import type { Skill } from '../types';
import { English, worksheet } from './English';
import { LessonBoard, worksheet as topicSheet } from './LessonBoard';
import { voiceLines as tileLines } from './questions';
import { voiceLines as topicLines } from './topics';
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
/** Both boards' lines, each once. */
const voiceLines = () => [...new Map([...tileLines(), ...topicLines()].map((line) => [line.text, line])).values()];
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
    topics: {
      id: 'topics',
      name: 'Listen, build and find',
      component: LessonBoard,
      worksheet: topicSheet,
      defaultParams: { topic: 'hear-rhyme', questionsPerRound: 3 },
    },
  },
};
