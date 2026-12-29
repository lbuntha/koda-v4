import { createMixer, type Mixer } from '../kit/early/mixer';
import { examples, type Card, type Scene } from './scenarios';

interface Settings {
  mode?: string;
  modes?: string[];
  practice?: boolean;
  questionsPerRound?: number;
}
export interface Params extends Settings {
  question?: Settings;
}
export interface Question extends Scene {
  id: string;
  taskKind: string;
  expected: string;
  practice: boolean;
  line?: Card[];
  legend?: { symbol: Card; place: Card }[];
}
const mixer = createMixer();
const fixed = ['position', 'compass'];
const destinations = { 'Fruit stall': 1, Bakery: 1, School: 1 };
export const sequences = ['days', 'timeline', 'before'];
export const routes = ['route', 'draw'];
export const matching = ['tools', 'town', 'care', 'nature', 'terrain', 'needs', 'goods', 'roles', 'trade', 'save', 'fact'];

// Build the reference line and legend before the answers move. The map itself
// is shuffled independently of its key. Relative-position tasks keep their axes.
export function prepare(mode: string, scene: Scene, index: number, practice: boolean, mix: Mixer): Question {
  let { prompt, model, path } = scene;
  let cards = scene.key && index > 0 ? mix.shuffle(scene.choices) : scene.choices;
  if (practice && mode === 'route') {
    // On paper and in a mix the walk is only its two ends, among the three buildings.
    const ends = [path[0], path[path.length - 1]].map((i) => cards[i]);
    cards = cards.filter((c) => c.label in destinations);
    path = ends.map((c) => cards.indexOf(c));
  }
  const line = practice && routes.includes(mode) ? path.map((i) => cards[i]) : undefined;
  const legend = scene.key?.map((place, i) => ({ place, symbol: cards[i] }));
  if (practice && path.length > 1) {
    if (mode === 'days') {
      prompt = 'Which day comes next?';
      model = cards[0];
      path = [1];
    } else {
      prompt =
        routes.includes(mode) ? 'Where does the trip end?' : 'Which comes last?';
      path = path.slice(-1);
    }
  }
  const choices = fixed.includes(mode) || (mode === 'route' && !practice) ? cards : mix.shuffle(cards);
  const expected = path.map((i) => cards[i].label).join(' → ');
  return {
    ...scene,
    id: mode + '-' + index,
    taskKind: mode,
    prompt,
    model,
    choices,
    practice,
    expected,
    line,
    legend,
    strip: practice ? undefined : scene.strip,
    path: path.map((i) => choices.indexOf(cards[i])),
  };
}

export function questions(params: Params, mix = mixer) {
  const setup = { ...params, ...params.question };
  const mode = setup.mode ?? 'helpers';
  const practice = Boolean(setup.practice);
  const modes = setup.modes ?? [mode];
  // Pick without replacement within this round. Keep the mixer across rounds.
  const count = Math.min(modes.length, setup.questionsPerRound ?? 5);
  const deck = practice
    ? mix.shuffle(Array.from({ length: count }, () => mix.pick('unit:' + modes[0], modes, modes.length - 1)))
    : [mode];
  // Koda keeps the first example. The child meets the others in turn, so the next round is new.
  const pool = examples[mode].slice(1);
  const scenes = new Map<number, Scene>();
  const teach = (index: number) => {
    if (!scenes.has(index)) scenes.set(index, mix.pick('teach:' + mode, pool, Math.max(2, pool.length - 2)));
    return scenes.get(index)!;
  };
  return {
    practice,
    total: setup.questionsPerRound ?? (practice ? 5 : 3),
    demonstration: () => prepare(mode, examples[mode][0], 0, false, mix),
    build: (index: number) => {
      const topic = deck[(index - 1) % deck.length];
      const scene = practice ? mix.pick(topic, examples[topic]) : teach(index);
      return prepare(topic, scene, index, practice, mix);
    },
  };
}
