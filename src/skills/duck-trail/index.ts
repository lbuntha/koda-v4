import { describeSkill } from '../describe';
import type { Skill } from '../types';
import manifest from './manifest.json';
import lessons from './lessons.json';
import { Trail } from './activities/Trail';
import { voiceLines } from './internal/voiceLines';
export const skill: Skill = {
  ...describeSkill(manifest, lessons),
  voiceLines,
  activities: { board: { id: 'board', name: 'Duck Trail', defaultParams: { stage: 0 }, component: Trail } },
};
