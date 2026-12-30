import { createMixer, type Mixer } from '../kit/early/mixer';
import { bank, type Example } from './examples';
import english from './locales/en.json';
import { BASE_LANGUAGE, currentLanguage, translate } from '../../lib/i18n';
import { liveWords, skillLines } from '../kit/i18n';
import type { VoiceLine } from '../types';

/** Interface words, in the language on screen. */
export const words = liveWords('kindergarten-science', english);
/** One of the English lines below, in the language on screen. */
export const line = skillLines('kindergarten-science');

export const labs = [
  'bend',
  'absorb',
  'cover',
  'melt',
  'float',
  'force',
  'road',
  'magnetic',
  'poles',
  'shadow',
  'lamp',
  'through',
  'vibrate',
  'plants',
  'drainage',
  'shade',
];
export const hands = [
  'material',
  'state',
  'push',
  'track',
  'signal',
  'living',
  'parts',
  'babies',
  'habitat',
  'biomes',
  'dry',
  'shelter',
  'conserve',
  'reuse',
  'chart',
];
export interface Settings {
  mode?: string;
  practice?: boolean;
  modes?: string[];
  questionsPerRound?: number;
}
export interface Params extends Settings {
  question?: Settings;
}
const names: Record<string, string> = {
  'tree-small': 'Small tree',
  'tree-middle': 'Tree',
  'tree-big': 'Tall tree',
  'carrot-small': 'Carrot',
  'carrot-middle': 'Carrot',
  'pencil-middle': 'Pencil',
  'kit-bell': 'Bell',
  'kit-sound': 'Speaker',
  '@freezer': 'Freezer',
  'flower-middle': 'Flower',
  glass: 'Glass',
  'ice-cream': 'Ice cream',
  'cube-red': 'Red block',
  'cube-blue': 'Blue block',
  'cube-green': 'Green block',
  'cube-purple': 'Purple block',
};
export const pictures = (card: string) => card.split('|')[0].split('+').filter(Boolean);
export const label = (card: string) => {
  const name =
    card.split('|')[1] ??
    pictures(card)
      .map((p) => names[p] ?? p.replaceAll('-', ' '))
      .join(' and ');
  return name.charAt(0).toUpperCase() + name.slice(1);
};
export interface Scene extends Example {
  choices: string[];
  mode: string;
}
export interface Question extends Scene {
  id: string;
  taskKind: string;
  expected: string;
  trial?: Scene;
}
const mix = createMixer();
export function deck(params: Params, m: Mixer = mix) {
  const config = { ...params, ...params.question };
  const practice = !!config.practice;
  const mode = config.mode ?? 'texture';
  const modes = config.modes ?? [mode];
  const total = config.questionsPerRound ?? (practice ? 5 : 3);
  // Defer drawing the deck until Koda presents a question. StrictMode may
  // discard the first component initializer and must not consume half the pool.
  let topics: string[] | undefined;
  let scored: Example[] | undefined;
  let trials: Example[] = [];
  const cache = new Map<number, Question>();
  function scene(topic: string, example: Example): Scene {
    return { ...example, mode: topic, choices: m.shuffle([example.answer, ...example.others]) };
  }
  // Draw scored examples separately so a replay gets the other half of the pool.
  const pool = bank[mode].slice(1);
  function build(index: number): Question {
    const old = cache.get(index);
    if (old) return old;
    if (!topics) {
      topics = practice
        ? m.shuffle(Array.from({ length: total }, () => m.pick('mix:' + modes[0], modes, modes.length - 1)))
        : [mode];
    }
    if (!scored && !practice) {
      scored = Array.from({ length: total }, () => m.pick('lesson:' + mode, pool, pool.length - 1));
      trials = m.shuffle(pool.filter((item) => !scored!.includes(item)));
    }
    const topic = index === 0 ? mode : topics[(index - 1) % topics.length];
    const item =
      index === 0 ? bank[mode][0] : practice ? m.pick('practice:' + topic, bank[topic]) : scored![(index - 1) % total];
    const trial =
      index > 0 && !practice && labs.includes(topic) ? scene(topic, trials[(index - 1) % trials.length]) : undefined;
    const q = { ...scene(topic, item), trial, id: topic + '-' + index, taskKind: topic, expected: label(item.answer) };
    cache.set(index, q);
    return q;
  }
  return { build, total, practice, demonstration: () => build(0) };
}
function questionParts(scene: Scene): string[] {
  // Always name unfamiliar test samples. No reading or color vocabulary is needed to play.
  if (
    ['bend', 'absorb', 'float', 'state', 'through', 'magnetic', 'material'].includes(scene.mode) &&
    !scene.prompt.toLowerCase().includes(label(scene.subject).toLowerCase())
  )
    return [label(scene.subject), scene.prompt];
  if (scene.mode === 'push') return [scene.prompt, 'Push or pull?'];
  return [scene.prompt];
}
const inEnglish = (parts: string[], mode: string) => parts.join(mode === 'push' ? ' ' : '. ');
/** The question as it is written on screen. */
export function promptFor(scene: Scene) {
  const parts = questionParts(scene);
  if (currentLanguage() === BASE_LANGUAGE) return inEnglish(parts, scene.mode);
  return parts.map((part) => said(part)).join(scene.mode === 'push' ? ' ' : '៖ ');
}
/** The question as it is spoken. Outside English its parts are short recordings, one after another. */
export function spokenFor(scene: Scene): string[] {
  if (currentLanguage() === BASE_LANGUAGE) return [promptFor(scene)];
  return questionParts(scene).map((part) => said(part));
}
const said = (part: string, lang?: string) =>
  part === english.pushOrPull ? translate('skills.kindergarten-science.pushOrPull', undefined, lang) : line(part, lang);
/** Every short line Koda says in another language, beside its English. */
export function voiceLines(lang: string): VoiceLine[] {
  const parts = new Set<string>();
  for (const [mode, list] of Object.entries(bank))
    for (const item of list) {
      for (const part of questionParts({ ...item, mode, choices: [] })) parts.add(part);
      for (const card of [item.answer, ...item.others]) {
        parts.add(label(card));
        if (labs.includes(mode)) parts.add(observation({ ...item, mode }, card));
      }
      if (hands.includes(mode) && mode !== 'track' && item.subject) parts.add(label(item.subject));
    }
  const keys = ['watch', 'yourTurn', 'guess', 'tryIt', 'again'] as const;
  return [
    ...keys.map((key) => ({ text: translate('skills.kindergarten-science.' + key, undefined, lang), base: english[key] })),
    ...[...parts].map((part) => ({ text: said(part, lang), base: part })),
  ];
}
/** The English lines: whole sentences. */
export function lines() {
  const speech = new Set([english.watch, english.yourTurn, english.practice, english.tryIt, english.again]);
  for (const [mode, list] of Object.entries(bank))
    for (const item of list) {
      const spoken = inEnglish(questionParts({ ...item, mode, choices: [] }), mode);
      speech.add(spoken);
      if (labs.includes(mode)) {
        speech.add(english.guess + ' ' + spoken);
        for (const choice of [item.answer, ...item.others]) speech.add(observation({ ...item, mode }, choice));
      }
      if (hands.includes(mode) && mode !== 'track' && item.subject) speech.add(label(item.subject));
      for (const s of [item.answer, ...item.others]) speech.add(label(s));
    }
  return [...speech];
}

// In a controlled experiment describe what the child actually tried. In an
// observation (such as floating), describe the outcome regardless of their guess.
export function observation(scene: Example & { mode: string }, choice: string) {
  const matches = scene.answer === choice;
  const [result] = pictures(scene.answer);
  const [used] = pictures(choice);
  switch (scene.mode) {
    case 'cover':
      return matches ? 'The cover kept the basket dry.' : 'Water got through the cover.';
    case 'force':
      return used === '@strong' ? 'The bigger push sent it farther.' : 'The smaller push sent it a short way.';
    case 'road':
      return used === '@smooth' ? 'It rolled farther on the smooth track.' : 'The bumps slowed it down.';
    case 'shadow':
      return matches ? 'It blocked the light and made a dark shadow.' : 'Light passed through the clear glass.';
    case 'lamp':
      return used === '@near' ? 'Moving closer made the shadow bigger.' : 'Moving away made the shadow smaller.';
    case 'shade':
      return matches ? 'The roof blocked the sun.' : 'The shadow missed the animal.';
    case 'plants':
      return matches
        ? 'Now the plant has light and water.'
        : 'The plant still needs ' + label(scene.answer).toLowerCase() + '.';
    case 'drainage':
      return result === '@quick' ? 'Water slipped quickly through the gaps.' : 'The clay slowed the water down.';
    case 'magnetic':
      return result === '@attract' ? 'The magnet pulled it closer.' : 'The magnet did not pull it.';
    case 'poles':
      return result === '@apart' ? 'Matching ends pushed apart.' : 'Opposite ends pulled together.';
    case 'melt':
      return result === '@puddle' ? 'The ice melted into water.' : 'The ice stayed frozen.';
    case 'float':
      return result === '@float' ? 'It floated at the surface.' : 'It sank to the bottom.';
    case 'vibrate':
      return result === '@shake' ? 'It vibrated as it made sound.' : 'It stayed still.';
    case 'bend':
      return result === '@bend' ? 'It bent easily.' : 'It stayed stiff.';
    case 'absorb':
      return result === '@soak' ? 'The drop soaked in.' : 'The drop stayed on top.';
    case 'through':
      return result === '@visible' ? 'Light passed through and we saw the toy.' : 'The material blocked the view.';
    default:
      return label(scene.answer);
  }
}
export { bank };
