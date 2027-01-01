import { seededRandom } from '../../kit/round/answerChoices';
import { createMixer } from '../../kit/early/mixer';

export const groups = {
  fruit: ['apple', 'banana', 'mango', 'orange'],
  animals: [
    'dog',
    'cat',
    'cow',
    'sheep',
    'horse',
    'goat',
    'pig',
    'elephant',
    'rabbit',
    'monkey',
    'lion',
  ],
  travel: ['train', 'car', 'bus', 'ship', 'boat', 'van', 'jet'],
  furniture: ['chair', 'sofa-middle', 'table', 'bed', 'shelf'],
  sea: ['octopus', 'whale', 'crab', 'fish', 'shell'],
  shapes: [
    'circle-blue',
    'square-purple',
    'triangle-red',
    'rectangle-green',
    'heart',
    'star',
  ],
  vegetables: ['carrot-middle', 'corn', 'broccoli', 'onion', 'eggplant'],
  body: ['ear', 'eyes', 'hand', 'nose', 'tongue', 'tooth'],
  music: ['guitar', 'drum', 'xylophone', 'gong', 'bell'],
  kitchen: ['fork', 'spoon', 'bowl', 'pan', 'plate', 'teapot', 'cup', 'pot'],
  jobs: [
    'doctor',
    'teacher',
    'baker',
    'farmer',
    'nurse',
    'firefighter',
    'driver',
    'police',
  ],
  plants: ['leaf', 'flower', 'roots', 'stem', 'seed'],
  weather: ['rain', 'snow', 'cloud', 'storm', 'hail', 'sun'],
  toys: ['ball', 'kite', 'doll', 'balloon', 'yo-yo'],
  insects: ['bee', 'butterfly', 'ant', 'firefly', 'bug', 'caterpillar'],
  clothes: ['dress', 'hat', 'shoe', 'sock', 'cap'],
} as const;
export type Group = keyof typeof groups;
/** Groups that share something, such as a drum that is also a toy. They never meet on one board. */
export const clashes: [Group, Group][] = [
  ['music', 'toys'],
  ['travel', 'toys'],
  ['clothes', 'toys'],
  ['kitchen', 'furniture'],
  ['kitchen', 'fruit'],
  ['kitchen', 'vegetables'],
  ['plants', 'fruit'],
  ['plants', 'vegetables'],
  ['animals', 'sea'],
  ['animals', 'insects'],
  ['body', 'shapes'],
  ['weather', 'shapes'],
];
const clash = (a: Group, b: Group) =>
  clashes.some((pair) => pair.includes(a) && pair.includes(b));
type Spec = {
  /** The groups this level draws from, so a replay brings a new board. */
  pool: Group[];
  folders: number;
  count: number;
  words: boolean;
  linked: boolean;
  /** Folders open at one time. The next one opens when a folder is full. */
  open: number;
  /** Fewest and most times a card must wait on another ribbon. */
  waits?: [number, number];
};
const everyday: Group[] = [
  'fruit',
  'animals',
  'travel',
  'clothes',
  'sea',
  'furniture',
];
const more: Group[] = [...everyday, 'vegetables', 'shapes'];
const all = Object.keys(groups) as Group[];
export const levels: Spec[] = [
  {
    pool: everyday,
    folders: 2,
    count: 2,
    words: false,
    linked: false,
    open: 2,
  },
  { pool: more, folders: 3, count: 3, words: false, linked: false, open: 3 },
  { pool: more, folders: 3, count: 3, words: true, linked: false, open: 3 },
  { pool: more, folders: 3, count: 3, words: false, linked: true, open: 3 },
  {
    pool: more,
    folders: 4,
    count: 4,
    words: true,
    linked: true,
    open: 3,
    waits: [1, 1],
  },
  {
    pool: more,
    folders: 5,
    count: 4,
    words: true,
    linked: true,
    open: 4,
    waits: [1, 2],
  },
  {
    pool: ['body', 'clothes', 'toys', 'music', 'weather', 'kitchen'],
    folders: 3,
    count: 3,
    words: false,
    linked: false,
    open: 3,
  },
  {
    pool: ['jobs', 'body', 'travel', 'music', 'clothes', 'kitchen'],
    folders: 3,
    count: 4,
    words: true,
    linked: false,
    open: 3,
  },
  {
    pool: ['plants', 'insects', 'weather', 'sea', 'animals', 'vegetables'],
    folders: 3,
    count: 4,
    words: false,
    linked: true,
    open: 2,
    waits: [1, 2],
  },
  {
    pool: ['toys', 'kitchen', 'furniture', 'clothes', 'body', 'music'],
    folders: 4,
    count: 4,
    words: true,
    linked: true,
    open: 3,
    waits: [1, 2],
  },
  {
    pool: all,
    folders: 4,
    count: 4,
    words: true,
    linked: true,
    open: 2,
    waits: [2, 4],
  },
  {
    pool: all,
    folders: 5,
    count: 4,
    words: true,
    linked: true,
    open: 3,
    waits: [2, 4],
  },
];
export type Card = { id: string; group: Group; word: boolean };
export type Deal = {
  folders: Group[];
  columns: Card[][];
  linked: boolean;
  count: number;
  open: number;
};
/** The most cards one ribbon holds. */
const ROOM = 6;
/** The folders of round `index`: groups not met yet in this play come first. */
function foldersFor(level: Spec, index: number, seed: string): Group[] {
  const mix = createMixer(seededRandom(seed));
  const met = new Map<Group, number>();
  let chosen: Group[] = [];
  for (let round = 1; round <= index; round++) {
    do {
      chosen = [];
      const order = mix
        .shuffle(level.pool)
        .sort((a, b) => (met.get(a) ?? 0) - (met.get(b) ?? 0));
      // Now and then any order, for a pool whose fresh groups all clash.
      for (const group of mix.random() < 0.7 ? order : mix.shuffle(order))
        if (
          chosen.length < level.folders &&
          !chosen.some((other) => clash(group, other))
        )
          chosen.push(group);
    } while (chosen.length < level.folders);
    for (const group of chosen) met.set(group, (met.get(group) ?? 0) + 1);
  }
  return mix.shuffle(chosen);
}
export function deal(
  stage: number,
  index: number,
  seed: string,
  pace = 0,
): Deal {
  const level = levels[stage] ?? levels[0];
  const folders = foldersFor(level, index, seed + '/' + stage);
  const mix = createMixer(seededRandom(seed + '/' + stage + '/' + index));
  const count = Math.max(2, level.count + (pace < 0 ? -1 : 0));
  const pile = folders.flatMap((group) =>
    mix
      .shuffle<string>(groups[group])
      .slice(0, count)
      .map((id, i) => ({ id, group, word: level.words && i % 2 === 1 })),
  );
  for (let turn = 0; ; turn++) {
    const deck = mix.shuffle(pile);
    // A ready pair on the first linked board makes the stack rule visible.
    if (level.linked && index === 1) {
      const pair = deck.findIndex(
        (item, i) => i !== count - 1 && item.group === deck[count - 1].group,
      );
      [deck[count - 2], deck[pair]] = [deck[pair], deck[count - 2]];
    }
    const columns = folders.map((_, i) =>
      deck.slice(i * count, i * count + count),
    );
    // After many tries without a board worth planning, every folder is open.
    const board = {
      folders,
      linked: level.linked,
      columns,
      count,
      open: turn < 900 ? level.open : folders.length,
    };
    if (board.open >= folders.length) return board;
    const needed = waits(board),
      [fewest, most] = level.waits ?? [1, 4];
    if (needed >= fewest && needed <= most) return board;
  }
}
const left = (columns: Card[][]) =>
  columns.reduce((n, col) => n + col.length, 0);
/** Folders a card may go in now: the first few that are not full. */
export function openFolders(board: Deal): Group[] {
  const waiting = board.folders.filter((group) =>
    board.columns.some((col) => col.some((c) => c.group === group)),
  );
  return waiting.slice(0, board.open);
}
/** The columns once every bottom card with an open folder has gone in. */
function fileAll(board: Deal): Card[][] {
  let columns = board.columns;
  for (;;) {
    const open = openFolders({ ...board, columns });
    const at = columns.findIndex(
      (col) => col.length > 0 && open.includes(col[col.length - 1].group),
    );
    if (at < 0) return columns;
    columns = columns.map((col, i) => (i === at ? col.slice(0, -1) : col));
  }
}
/**
 * The fewest times cards must wait on another ribbon before the board clears.
 * Infinity when it cannot clear; the moves looked at so far on a very long search.
 */
export function waits(board: Deal): number {
  const seen = new Set<string>();
  let states = [fileAll(board)];
  for (let moves = 0; states.length; moves++) {
    if (states.some((columns) => !left(columns))) return moves;
    if (seen.size > 2500) return moves;
    const next: Card[][][] = [];
    for (const columns of states)
      for (const [from, col] of columns.entries()) {
        if (!col.length) continue;
        const group = col[col.length - 1].group;
        let run = 1;
        while (run < col.length && col[col.length - 1 - run].group === group)
          run++;
        for (const [to, other] of columns.entries()) {
          if (
            to === from ||
            (other.length
              ? other[other.length - 1].group !== group
              : run === col.length)
          )
            continue;
          for (let n = Math.min(run, ROOM - other.length); n > 0; n--) {
            const then = fileAll({
              ...board,
              columns: columns.map((c, i) =>
                i === from
                  ? c.slice(0, -n)
                  : i === to
                    ? [...c, ...col.slice(-n)]
                    : c,
              ),
            });
            const key = then
              .map((c) => c.map((card) => card.group).join())
              .sort()
              .join('|');
            if (seen.has(key)) continue;
            seen.add(key);
            next.push(then);
          }
        }
      }
    states = next;
  }
  return Infinity;
}
export const canClear = (board: Deal) => waits(board) < Infinity;
/** Wrong folders a board forgives: one in eight cards. A second miss on the same card always counts. */
export const slipsAllowed = (board: Deal) =>
  Math.floor((board.count * board.folders.length) / 8);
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
  const columns = board.columns.map((col) =>
    col.filter((c) => !moving.includes(c)),
  );
  if ('folder' in target) {
    if (!openFolders(board).includes(target.folder)) return 'closed';
    if (moving.some((card) => card.group !== moving[0].group)) return 'mixed';
    if (moving[0].group !== target.folder) return 'wrong';
  } else {
    const dest = columns[target.column];
    if (!board.linked || source === target.column || !dest) return 'cancel';
    if (dest.length && dest[dest.length - 1].group !== moving[0].group)
      return 'join';
    if (dest.length + moving.length > ROOM) return 'space';
    dest.push(...moving);
  }
  return { ...board, columns };
}
