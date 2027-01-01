import {
  createAsker,
  finish,
  setupOf,
  type Asker,
  type Draft,
  type ReadingCard,
  type Unit,
} from '../../kit/board';
import { createMixer } from '../../kit/early/mixer';
import { seededRandom } from '../../kit/round/answerChoices';
import cards from './cards.json';

export const FIRST = 'e01-01';
export const bank: Record<string, ReadingCard[]> = cards as Record<string, ReadingCard[]>;
const make = (topic: string, at: number, practice = false): Draft => {
  const card = bank[topic][at];
  // The seven retrieval items check only the companion skill. Save the full writing routine for transfer.
  const brief = practice && !topic.endsWith('practice');
  return {
    reply: {
      ...card,
      type: 'reading',
      joinParts: topic === 'e01-03' || topic === 'e02-03',
      ref: 'grade3-english/' + topic + '.' + (at + 1),
      exactCase: /^e13-|^e11-04|^e11-practice|^e12-04|^e12-practice/.test(topic),
      ...(brief ? { write: undefined, checks: undefined, plan: undefined } : {}),
    },
    ...(brief && card.write ? { ask: { key: 'review.' + topic } } : {}),
  };
};
export const makers: Unit = Object.fromEntries(
  Object.keys(bank).map((topic) => [topic, ({ pick }) => make(topic, pick(0, bank[topic].length - 1))]),
);
const shared = createAsker({ makers, first: FIRST, tag: 'g3e' });
const shuffle = createMixer();
const teachingOrder = new Map<string, number[]>();
const demoOf: Asker['demoOf'] = (topic) =>
  finish(topic, make(topic, 0), createMixer(seededRandom('model-' + topic)), 'g3e', {
    id: 'demo-' + topic,
    demo: true,
  });
const questionFor: Asker['questionFor'] = (params, index, pace = 0, paper = false) => {
  const { mode = FIRST, practice, modes = [], seed, questionsPerRound = 5, challenge } = setupOf(params);
  const step = paper ? (index % questionsPerRound) + 1 : Math.max(1, index);
  const mix = seed ? createMixer(seededRandom(seed + '/' + mode + '/' + step)) : shuffle;
  if (practice) {
    const transfer = step === questionsPerRound;
    const topic = transfer ? (challenge ?? mode) : modes[(step - 1) % modes.length];
    const at = transfer ? mix.pick(mode, [0, 1]) : 8 + (Math.floor((step - 1) / modes.length) % 2);
    return finish(topic, make(topic, at, true), mix, 'g3e');
  }
  const all = bank[mode];
  const long = all.findIndex((c) => c.anchor);
  const pool = all.map((_, i) => i).filter((i) => i > 0 && i < 8 && i !== long);
  const key = mode + (paper ? '/print' : '');
  let order = teachingOrder.get(key);
  if (seed || !order || step === 1) {
    order = seed ? createMixer(seededRandom(seed + '/' + key)).shuffle(pool) : shuffle.shuffle(pool);
    // Include both forms of big and the target abstract noun in every first pass.
    const required = mode === 'e12-03' ? [1, 2] : mode === 'e02-04' ? [2] : [];
    for (const item of required) {
      const i = order.indexOf(item);
      if (i >= questionsPerRound) {
        const j = required.indexOf(item);
        [order[i], order[j]] = [order[j], order[i]];
      }
    }
    if (!seed) teachingOrder.set(key, order);
  }
  // Keep a full reading at the end, even when an earlier step needed extra help.
  const position = (step - 1) % order.length;
  if (!seed && !paper && pace && mode !== 'e12-03' && mode !== 'e02-04' && position + 1 < order.length) {
    const len = (i: number) => all[order[i]].page.length;
    if ((len(position + 1) - len(position)) * pace > 0)
      [order[position], order[position + 1]] = [order[position + 1], order[position]];
  }
  const at = long >= 0 && step === questionsPerRound ? long : order[position];
  return finish(mode, make(mode, at), mix, 'g3e');
};
export const ask: Asker = { ...shared, demoOf, questionFor };
