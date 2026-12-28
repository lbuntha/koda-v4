import { describe, expect, it } from 'vitest';
import { closed, drawnShape, judge, samples } from './projects';
import { outline, shippedItems } from './pictures';

const house = shippedItems[0].strokes;

const walls = outline(house[0]);
const side = (i: number, dx = 0) => {
  const c = [[200, 420], [800, 420], [800, 860], [200, 860], [200, 420]];
  return [c[i], c[i + 1]].map(([x, y]) => ({ x: x + dx, y }));
};

it('lets a child draw a rectangle one side at a time', () => {
  const kinds = [1, 2, 3, 4].map((n) => judge(walls, [0, 1, 2, 3].slice(0, n).map((i) => side(i)), 'A').kind);
  expect(kinds).toEqual(['part', 'part', 'part', 'done']);
});
it('turns away a line off the path and ignores a tap', () => {
  expect(judge(walls, [[{ x: 100, y: 100 }, { x: 900, y: 150 }]], 'A').kind).toBe('miss');
  expect(judge(walls, [[{ x: 200, y: 420 }]], 'A').kind).toBe('tap');
});
it('judges a copied shape by its shape, not its exact place', () => {
  const copy = [0, 1, 2, 3].map((i) => side(i, 90));
  expect(judge(walls, copy, 'C').kind).not.toBe('done');
  expect(judge(walls, copy, 'C', true).kind).toBe('done');
  const triangle = outline(house[1]);
  expect(judge(walls, [[...triangle, triangle[0]]], 'C', true).kind).toBe('miss');
});
it("keeps the child's own lines: the shape to colour follows them, not the model", () => {
  const own = drawnShape(walls, [0, 1, 2, 3].map((i) => side(i, 40)));
  expect(Math.min(...own.map((p) => p.x))).toBe(240);
  expect(Math.max(...own.map((p) => p.x))).toBeGreaterThan(820);
});
it('accepts a small circle drawn slowly by a shaky hand', () => {
  const circle = outline(house[3]);
  const slow = [...circle, circle[0]].flatMap((a, i, all) => {
    const b = all[i + 1] ?? a;
    return Array.from({ length: 6 }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / 6 + 14 * Math.sin((i * 6 + k) / 40), y: a.y + ((b.y - a.y) * k) / 6 + 14 * Math.cos((i * 6 + k) / 55) }));
  });
  expect(slow.length).toBeGreaterThan(150);
  expect(judge(circle, [slow], 'A').kind).toBe('done');
  expect(judge(circle, [slow], 'B').kind).toBe('done');
});

describe('a shape left open is not finished', () => {
  const open = (keep: number, wobble = 0) => {
    const pts = samples([...walls, walls[0]]);
    return pts.slice(0, Math.round(pts.length * keep)).map((p, i) => ({ x: p.x + wobble * Math.sin(i / 9), y: p.y + wobble * Math.cos(i / 13) }));
  };
  it.each(['A', 'B', 'C'] as const)('band %s, traced or copied', (band) => {
    for (const copying of [false, true]) {
      // One side missing, drawn in one line: more to do, with that side pointed out.
      const three = judge(walls, [open(0.79)], band, copying);
      expect(three.kind).toBe('part');
      expect((three as { gap?: unknown[] }).gap?.length).toBeGreaterThan(20);
      expect(judge(walls, [open(0.79), side(3)], band, copying).kind).toBe('done');
      // Nearly closed, with an unsteady hand, is closed.
      expect(judge(walls, [open(0.98, 16)], band, copying).kind).toBe('done');
    }
  });
  it('one line down the middle of a narrow shape is not the shape', () => {
    const post = outline(shippedItems.find((x) => x.id === 'art-tuktuk')!.strokes[2]);
    const middle = [{ x: 330, y: 220 }, { x: 330, y: 420 }];
    expect(judge(post, [middle], 'A').kind).not.toBe('done');
  });
  it('joins a small opening so the outline meets', () => {
    expect(closed([[{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 0, y: 60 }]])).toEqual([[{ x: 0, y: 60 }, { x: 0, y: 0 }]]);
    expect(closed([side(0), side(1), side(2), side(3)])).toEqual([]);
  });
});

it('a full oval is not a rectangle: it is turned away whole', () => {
  const oval = Array.from({ length: 60 }, (_, i) => ({ x: 500 + 300 * Math.cos((i / 59) * 2 * Math.PI), y: 640 + 220 * Math.sin((i / 59) * 2 * Math.PI) }));
  for (const copying of [false, true]) expect(judge(walls, [oval], 'B', copying)).toEqual({ kind: 'miss', all: true });
});
