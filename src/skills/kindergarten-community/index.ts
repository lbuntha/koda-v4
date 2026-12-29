import { registerSkillVoice } from '../../lib/voiceClips';
import { describeSkill } from '../describe';
import type { Skill } from '../types';
import { Community, worksheet } from './Board';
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
  defaultParams: { mode, questionsPerRound: 3 },
  component: Community,
  worksheet,
});

export const skill: Skill = {
  ...info,
  // English in every language, so its lines are kept apart from `voice.json`, which is matched to Khmer.
  voiceLines: () => lines.map((text) => ({ text, base: text })),
  activities: {
    explore: activity('explore', 'Picture questions', 'helpers'),
    match: activity('match', 'Move and match', 'tools'),
    map: activity('map', 'Picture map', 'key'),
    order: activity('order', 'Put in order', 'days'),
  },
};
