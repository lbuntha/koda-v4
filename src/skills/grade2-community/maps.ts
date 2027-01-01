import type { Mixer } from '../kit/early/mixer';
import { t, words, type Card } from './round';

export type Board = {
  tiles?: string[];
  start?: number;
  end?: number;
  via?: number;
  limit?: number;
  examples?: number[][];
  map?: 'world' | 'local' | 'region';
  points?: number[][];
  numbers?: string[];
};
export const cell = (i: number) => 'ABCD'[i % 4] + (Math.floor(i / 4) + 1);
export const distance = (i: number, j: number) =>
  Math.abs((i % 4) - (j % 4)) + Math.abs(Math.floor(i / 4) - Math.floor(j / 4));
export const adjacent = (board: Board, path: number[], i: number) =>
  distance(path.at(-1) ?? board.start!, i) === 1 &&
  !['×', '~'].includes(board.tiles![i]) &&
  !path.includes(i) &&
  i !== board.start &&
  path.length < board.limit!;
export function routeOK(board: Board, path: number[]) {
  return (
    path.at(-1) === board.end &&
    (board.via === undefined || path.includes(board.via)) &&
    path.every((n, i) => adjacent(board, path.slice(0, i), n))
  );
}
const globe = [
  [97, 44],
  [19, 9],
  [20, 53],
  [-57, -13],
  [-102, 49],
  [134, -25],
  [-138, -10],
  [-32, 9],
  [76, -21],
];
const capitals = [
  [104.92, 11.56],
  [103.2, 13.1],
  [103.86, 13.36],
  [104.18, 10.61],
  [106.03, 12.49],
  [105.97, 13.52],
  [105.46, 11.99],
];
const sites = [
  [103.87, 13.41],
  [104.68, 14.39],
  [104.54, 13.78],
  [105.04, 12.87],
  [104.91, 11.56],
];
export function makeMap(q: Card, row: number, mix: Mixer) {
  const { kind } = q,
    { shuffle } = mix;
  if (['world', 'capital', 'region', 'siteMap'].includes(kind)) {
    const map = kind === 'world' ? 'world' : kind === 'region' ? 'region' : 'local';
    const [west, north, east, south] =
      map === 'world'
        ? [-180, 90, 180, -90]
        : map === 'region'
          ? [96, 24, 112, 6]
          : [101.8, 14.9, 107.9, 10.1];
    const coords =
      kind === 'world'
        ? globe
        : kind === 'region'
          ? [
              [104.9, 12.5],
              [100.4, 15],
              [102.6, 19.5],
              [108.5, 15.7],
            ]
          : kind === 'capital'
            ? capitals
            : sites;
    const labels = words(
      kind === 'world'
        ? 'continents'
        : kind === 'region'
          ? 'countries'
          : kind === 'capital'
            ? 'cities'
            : 'sites',
    );
    const target =
      kind === 'region' || kind === 'capital'
        ? 0
        : kind === 'world' && q.topic === 'c02-05'
          ? [0, 6, 1, 7, 2, 8, 3, 4, 5][row % 9]
          : row % (kind === 'world' ? 6 : 5);
    const ids = shuffle([
      target,
      ...shuffle(coords.map((_, i) => i).filter((i) => i !== target)).slice(0, kind === 'region' ? 3 : 2),
    ]);
    const points = ids.map((i) => [
      ((coords[i][0] - west) * 100) / (east - west),
      ((north - coords[i][1]) * 100) / (north - south),
    ]);
    const numbers = shuffle(['1', '2', '3', '4'].slice(0, ids.length));
    q.board = { map, points, numbers };
    q.options = [...numbers].sort();
    q.answer = [numbers[ids.indexOf(target)]];
    q.clue = kind === 'siteMap' ? labels[target] + ' · ' + words('captions')[target] : labels[target];
    // A key names the numbers, but not where the child must know the continent.
    if (kind === 'siteMap' || q.topic === 'c02-05') q.rows = ids.map((i, n) => [numbers[n], labels[i]]).sort(([a], [b]) => Number(a) - Number(b));
    return true;
  }
  if (kind === 'mekong') {
    const ids = [5, 4, 6, 0].filter((_, i) => row % 5 !== i);
    q.answer = ids.map((i) => words('cities')[i]);
    q.options = shuffle(q.answer);
    q.multi = q.ordered = true;
    q.board = {
      map: 'local',
      numbers: ids.map((i) => words('cities')[i]),
      points: ids.map((i) => [((capitals[i][0] - 101.8) * 100) / 6.1, ((14.9 - capitals[i][1]) * 100) / 4.8]),
    };
    return true;
  }
  if (kind === 'legend') {
    const ids = shuffle([0, 1, 2, 3, 4]),
      places = words('places');
    const symbols = shuffle(['●', '◆', '▲', '■', '★']);
    q.clue = symbols[0];

    q.answer = [places[ids[0]]];
    q.options = shuffle(ids.map((i) => places[i]));
    const order = shuffle(ids);
    q.images = order.map((i) => ['school', 'stall', 'hospital', 'tree-big', 'farm'][i]);
    q.rows = order.map((i) => [symbols[ids.indexOf(i)], i === ids[0] ? '?' : places[i]]);
    return true;
  }
  if (
    ![
      'grid',
      'compass',
      'distance',
      'double',
      'route',
      'bridge',
      'river',
      'land',
      'neck',
      'town',
      'stop',
      'count',
    ].includes(kind)
  )
    return false;
  const tiles = Array<string>(16).fill('');
  const board: Board = { tiles };
  q.board = board;
  const spin = (n: number) => {
    let x = n % 4,
      y = Math.floor(n / 4);
    if (row % 8 >= 4) x = 3 - x;
    for (let r = 0; r < row % 4; r++) [x, y] = [3 - y, x];
    return y * 4 + x;
  };
  const mark = (n: number, v: string) => {
    tiles[spin(n)] = v;
  };
  const choose = (n: number) => {
    q.options = Array.from({ length: 16 }, (_, i) => cell(i));
    q.answer = [cell(spin(n))];
  };
  if (kind === 'count') {
    const houses = 2 + (row % 8);
    shuffle(tiles.map((_, i) => i))
      .slice(0, houses + 3)
      .forEach((i, k) => (tiles[i] = k < houses ? 'house' : 'tree-big'));
    q.fields = [t('answer')];
    q.values = [houses];
  } else if (kind === 'land' || kind === 'neck') {
    tiles.fill('~');
    const island = kind === 'land' && row % 2 === 0;
    const block = row % 3 === 0 ? [5, 6, 9] : row % 3 === 1 ? [5, 6, 10] : [5, 6, 9, 10];
    block.forEach((i) => mark(i, 'land'));
    if (!island) {
      mark(13, 'land');
      mark(12, 'land');
      mark(14, 'land');
      mark(15, 'land');
      mark(9, 'land');
      mark(10, '~');
    }
    if (kind === 'neck') choose(9);
    else {
      q.options = [t('island'), t('peninsula')];
      q.answer = [q.options[+!island]];
    }
    q.clue = '■ ' + t('land') + ' · ≈ ' + t('sea');
  } else if (kind === 'grid') {
    const target = (row * 7) % 16;
    q.clue = cell(target);
    choose(target);
  } else if (kind === 'town') {
    const start = row % 2 ? 0 : 5;
    mark(start, 'school');
    mark(start + 2, 'tree-big');
    choose(start + 1);
  } else if (kind === 'compass' || kind === 'distance') {
    const start = spin(0),
      end = spin([6, 9, 10, 11, 15][row % 5]);
    tiles[start] = 'house';
    if (kind === 'distance') {
      tiles[end] = 'school';
      q.fields = [t('steps')];
      q.values = [distance(start, end)];
    } else {
      const x = (end % 4) - (start % 4),
        y = Math.floor(end / 4) - Math.floor(start / 4);
      q.clue =
        t('north') +
        ' ↑ · ' +
        shuffle([Math.abs(x) + (x > 0 ? ' →' : ' ←'), Math.abs(y) + (y > 0 ? ' ↓' : ' ↑')]).join('   ');
      choose([6, 9, 10, 11, 15][row % 5]);
    }
  } else {
    const first = [1, 2, 3, 7, 11, 15],
      second = [4, 8, 12, 13, 14, 15];
    let paths = [first];
    mark(0, 'house');
    mark(15, 'school');
    if (kind === 'double') paths.push(second);
    if (kind === 'route') {
      mark(row % 2 ? 4 : 8, '×');
      mark(6, '×');
    }
    if (kind === 'stop') {
      mark(2, 'stall');
      board.via = spin(2);
    }
    if (kind === 'bridge') {
      [4, 5, 6, 7].forEach((i) => mark(i, '~'));
      mark(7, '═');
      mark(4, '×');
      mark(15, 'stall');
    }
    if (kind === 'river') {
      tiles.fill('~');
      const water = [0, 1, 5, 6, 10, 11, 15];
      paths = [water.slice(1)];
      water.forEach((i) => mark(i, 'river'));
      mark(0, 'mountain');
      mark(15, 'sea');
    }
    board.start = spin(0);
    board.end = spin(15);
    board.limit = 6;
    board.examples = paths.map((path) => path.map(spin));
    q.clue = t('steps') + ' ≤ 6';
    q.expected = board.examples.map((path) => path.map(cell).join(' → ')).join(' / ');
  }
  return true;
}
