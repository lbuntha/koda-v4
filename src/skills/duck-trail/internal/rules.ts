import { seededRandom } from '../../kit/round/answerChoices';
export const dirs = ['left', 'up', 'down', 'right'] as const;
export type Dir = (typeof dirs)[number];
export const badges = ['flower', 'leaf'] as const;
export type Pond = {
  rows: string[];
  start: number;
  home: number;
  ducks: number[];
  match: boolean;
  limit: number;
};
export type State = { at: number; joined: number[]; open: boolean };
export type Reason = 'water' | 'bridge' | 'order' | 'missing' | 'home' | 'short';
export const initial = (pond: Pond): State => ({ at: pond.start, joined: [], open: false });
export const cell = (rows: string[], at: number) =>
  rows[Math.floor(at / rows[0].length)]?.[at % rows[0].length];
const delta = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
export function step(p: Pond, s: State, dir: Dir): State | Reason {
  const w = p.rows[0].length;
  const [dx, dy] = delta[dir],
    x = (s.at % w) + dx;
  const at = s.at + dy * w + dx;
  const tile = cell(p.rows, at);
  if (x < 0 || x >= w || !tile || tile === '~') return 'water';
  if (tile === 'B' && !s.open) return 'bridge';
  const id = p.ducks.indexOf(at);
  let joined = s.joined;
  if (id !== -1 && !joined.includes(id)) {
    if (p.match && id !== joined.length) return 'order';
    joined = [...joined, id];
  }
  return { at, joined, open: s.open || tile === '*' };
}
export function run(p: Pond, cards: Dir[]) {
  const states = [initial(p)];
  let reason: Reason = 'short';
  for (const dir of cards.slice(0, p.limit)) {
    const next = step(p, states[states.length - 1], dir);
    if (typeof next === 'string') {
      reason = next;
      break;
    }
    states.push(next);
    if (next.at === p.home) {
      reason = next.joined.length === p.ducks.length ? 'home' : 'missing';
      break;
    }
  }
  return { states, reason };
}
// A shorter legal route is just as good. Never compare a child's cards to a stored key.
export function shortest(p: Pond) {
  const queue = [initial(p)],
    seen = new Set<string>();
  for (let depth = 1; queue.length && depth <= 10; depth++) {
    let left = queue.length;
    while (left--) {
      const s = queue.shift()!;
      for (const dir of dirs) {
        const n = step(p, s, dir);
        if (typeof n === 'string') continue;
        if (n.at === p.home) {
          if (n.joined.length === p.ducks.length) return depth;
          continue;
        }
        const key = n.at + '-' + n.open + '-' + n.joined.join('');
        if (!seen.has(key)) {
          seen.add(key);
          queue.push(n);
        }
      }
    }
  }
  throw Error('Unreachable dock ' + p.rows.join('/'));
}
// S start, F and L ducklings, H dock, * pad, B bridge. Never rotate the camera.
const maps = [
  ['~.H/SF./.~.', 'S../.F~/~H.', '~S./.F./..H'],
  ['S~H/.F./.~.', '..H/.~./SF.', 'F../.~H/S..'],
  ['S.F/.~./L.H', 'F.S/.~./HL.', '~LH/S.F/...'],
  ['S.L/.~./F.H', 'L.H/.~./S.F', '~.H/S.L/.F.'],
  ['S~H/.*B/F~~', 'S*~/F~H/.B.', 'F.B/S~H/.*~'],
  ['S.~H/.*BL/F.~~', 'S.~H/F*B./..~L', 'L.BH/.~*~/F.S~'],
];
export const stages = maps.length;
export function pondOf(stage: number, index: number, seed: string): Pond {
  const group = maps[stage] ?? maps[0];
  const rng = seededRandom(seed + '-' + stage);
  const spec = group[(index - 1 + Math.floor(rng() * group.length)) % group.length];
  let rows = spec.split('/');
  if (rng() < 0.5) rows.reverse();
  if (rng() < 0.5) rows = rows.map((r) => [...r].reverse().join(''));
  const data = rows.join('');
  const p = {
    rows,
    start: data.indexOf('S'),
    home: data.indexOf('H'),
    ducks: ['F', 'L'].map((d) => data.indexOf(d)).filter((i) => i >= 0),
    match: stage === 3 || stage === 5,
    limit: 0,
  };
  p.limit = shortest(p);
  return p;
}
