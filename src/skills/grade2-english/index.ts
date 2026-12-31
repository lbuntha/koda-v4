import { registerSkillVoice } from '../../lib/voiceClips';
import { translate } from '../../lib/i18n';
import { describeSkill } from '../describe';
import type { Skill, VoiceLine } from '../types';
import manifest from './manifest.json';
import lessons from './lessons.json';
import voice from './voice.json';
import audio from './audio/manifest.json';
import { Workshop, worksheet } from './Workshop';
import { bank } from './round';
import { challenges } from './challenges';

registerSkillVoice(
  audio,
  import.meta.glob<string>('./audio/**/*.m4a', { query: '?url', import: 'default', eager: true }),
  voice.groups,
  manifest.id,
);

export function voiceLines(lang = 'en'): VoiceLine[] {
  const inventory = new Map<string, VoiceLine>();
  const add = (key: string, label?: string) => {
    const path = `skills.grade2-english.${key}`;
    const text = translate(path, undefined, lang);
    inventory.set(text, { text, base: translate(path, undefined, 'en'), label });
  };
  for (const key of ['watch', 'turn', 'fix', 'challenge', 'praise', 'proof', 'build']) add(key);
  for (const id of Object.keys(bank)) {
    add(`lessons.${id}.audioPrompt`, id);
    add(`lessons.${id}.kidTip`, id);
  }
  // The stimuli stay in English in either interface language.
  for (const [label, cards] of Object.entries({ ...bank, ...challenges })) {
    for (const { listen } of cards) if (listen) inventory.set(listen, { text: listen, base: listen, label });
  }
  return [...inventory.values()];
}

export const skill: Skill = {
  ...describeSkill(manifest, lessons),
  voiceLines,
  opensWithQuestion: true,
  activities: {
    workshop: {
      id: 'workshop',
      name: 'English workshop',
      component: Workshop,
      worksheet,
      defaultParams: { mode: 'e09-03', questionsPerRound: 5 },
    },
  },
};
