import { seededRandom } from '../../kit/round/answerChoices';
import { createMixer } from '../../kit/early/mixer';

export const groups = {
  fruit: ['apple', 'banana', 'mango', 'orange'],
  animals: ['dog', 'cat', 'cow', 'sheep', 'horse', 'goat'],
  travel: ['train', 'car', 'bus', 'ship', 'boat'],
  furniture: ['chair', 'sofa-middle', 'table', 'bed', 'shelf'],
  sea: ['octopus', 'whale', 'crab', 'fish'],
  shapes: ['circle-blue', 'square-purple', 'triangle-red', 'rectangle-green', 'heart', 'star'],
  vegetables: ['carrot-middle', 'corn', 'broccoli', 'onion', 'eggplant'],
  body: ['ear', 'eyes', 'hand', 'nose', 'tongue', 'tooth'],
  music: ['guitar', 'drum', 'xylophone', 'gong'],
  kitchen: ['fork', 'spoon', 'bowl', 'pan', 'plate', 'teapot'],
  jobs: ['doctor', 'teacher', 'baker', 'farmer', 'nurse', 'firefighter'],
  plants: ['leaf', 'flower', 'roots', 'stem', 'seed'],
  weather: ['rain', 'snow', 'cloud', 'storm', 'hail'],
  toys: ['ball', 'kite', 'doll', 'balloon'],
  insects: ['bee', 'butterfly', 'ant', 'firefly'],
  clothes: ['dress', 'hat', 'shoe', 'sock'],
} as const;
export type Group = keyof typeof groups;
type Spec = { sets: Group[][]; count: number; words: boolean; linked: boolean };
export const levels: Spec[] = [
  {
    sets: [
      ['fruit', 'animals'],
      ['travel', 'clothes'],
      ['sea', 'furniture'],
    ],
    count: 2,
    words: false,
    linked: false,
  },
  {
    sets: [
      ['vegetables', 'fruit', 'travel'],
      ['furniture', 'shapes', 'sea'],
      ['animals', 'clothes', 'fruit'],
    ],
    count: 3,
    words: false,
    linked: false,
  },
  {
    sets: [
      ['fruit', 'sea', 'travel'],
      ['shapes', 'vegetables', 'furniture'],
      ['clothes', 'animals', 'fruit'],
    ],
    count: 3,
    words: true,
    linked: false,
  },
  {
    sets: [
      ['furniture', 'vegetables', 'sea'],
      ['animals', 'travel', 'fruit'],
      ['shapes', 'clothes', 'sea'],
    ],
    count: 3,
    words: false,
    linked: true,
  },
  {
    sets: [
      ['furniture', 'shapes', 'vegetables', 'sea'],
      ['fruit', 'clothes', 'animals', 'travel'],
      ['sea', 'vegetables', 'animals', 'furniture'],
    ],
    count: 4,
    words: true,
    linked: true,
  },
  {
    sets: [
      ['furniture', 'shapes', 'vegetables', 'sea', 'fruit'],
      ['animals', 'clothes', 'travel', 'fruit', 'shapes'],
      ['vegetables', 'sea', 'travel', 'furniture', 'clothes'],
    ],
    count: 4,
    words: true,
    linked: true,
  },
  {
    sets: [
      ['body', 'clothes', 'toys'],
      ['music', 'kitchen', 'furniture'],
      ['weather', 'plants', 'insects'],
    ],
    count: 3,
    words: false,
    linked: false,
  },
  {
    sets: [
      ['jobs', 'body', 'travel'],
      ['music', 'toys', 'kitchen'],
      ['clothes', 'jobs', 'furniture'],
    ],
    count: 4,
    words: true,
    linked: false,
  },
  {
    sets: [
      ['insects', 'plants', 'weather'],
      ['sea', 'weather', 'vegetables'],
      ['plants', 'shapes', 'fruit'],
    ],
    count: 4,
    words: false,
    linked: true,
  },
  {
    sets: [
      ['toys', 'kitchen', 'music', 'body'],
      ['furniture', 'clothes', 'toys', 'kitchen'],
      ['jobs', 'music', 'insects', 'weather'],
    ],
    count: 4,
    words: true,
    linked: true,
  },
  {
    sets: [
      ['jobs', 'body', 'clothes', 'travel'],
      ['music', 'furniture', 'kitchen', 'shapes'],
      ['plants', 'insects', 'weather', 'sea'],
    ],
    count: 4,
    words: true,
    linked: true,
  },
  {
    sets: [
      ['jobs', 'weather', 'clothes', 'music', 'insects'],
      ['body', 'furniture', 'toys', 'plants', 'travel'],
      ['sea', 'fruit', 'shapes', 'kitchen', 'vegetables'],
    ],
    count: 4,
    words: true,
    linked: true,
  },
];
export type Card = { id: string; group: Group; word: boolean };
export type Deal = { folders: Group[]; columns: Card[][]; linked: boolean; count: number };
export function deal(stage: number, index: number, seed: string, pace = 0): Deal {
  const level = levels[stage] ?? levels[0];
  const mix = createMixer(seededRandom(seed + '/' + stage + '/' + index));
  const folders = mix.shuffle(level.sets[(index - 1) % level.sets.length]);
  const count = Math.max(2, level.count + (pace < 0 ? -1 : 0));
  const pile = folders.flatMap((group) =>
    mix
      .shuffle<string>(groups[group])
      .slice(0, count)
      .map((id, i) => ({ id, group, word: level.words && i % 2 === 1 })),
  );
  const deck = mix.shuffle(pile);
  // A ready pair on the first linked board makes the stack rule visible.
  if (level.linked && index === 1) {
    const pair = deck.findIndex((item, i) => i !== count - 1 && item.group === deck[count - 1].group);
    [deck[count - 2], deck[pair]] = [deck[pair], deck[count - 2]];
  }
  const columns = folders.map((_, i) => deck.slice(i * count, i * count + count));
  return { folders, linked: level.linked, columns, count };
}
export function tail(board: Deal, id: string): Card[] {
  for (const col of board.columns) {
    const i = col.findIndex((c) => c.id === id);
    if (i !== -1) return col.slice(i, board.linked ? undefined : i + 1);
  }
  return [];
}
export type Destination = { folder: Group } | { column: number };
export function move(board: Deal, id: string, target: Destination) {
  const moving = tail(board, id);
  if (!moving.length) return 'cancel';
  const source = board.columns.findIndex((col) => col.includes(moving[0]));
  const columns = board.columns.map((col) => col.filter((c) => !moving.includes(c)));
  if ('folder' in target) {
    if (moving.some((card) => card.group !== moving[0].group)) return 'mixed';
    if (moving[0].group !== target.folder) return 'wrong';
  } else {
    const dest = columns[target.column];
    if (!board.linked || source === target.column || !dest) return 'cancel';
    if (dest.length && dest[dest.length - 1].group !== moving[0].group) return 'join';
    if (dest.length + moving.length > 6) return 'space';
    dest.push(...moving);
  }
  return { ...board, columns };
}
