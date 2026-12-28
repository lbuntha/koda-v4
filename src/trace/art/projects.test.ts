import { expect, it, vi } from 'vitest';
import { labelAreas, stepAreas } from '../paint/areas';
import { runChecks, allPass } from '../studio/checks';
import { newDraft } from '../studio/drafts';
import { collectionsFor } from '../studio/PicturesImport';
import { PICTURES, byAge, checkPicture, outline, paintId, readPictures, readyToPaint, shippedItems } from './pictures';
import { artBand, judge, matchScore, mix } from './projects';
import { ArtRound } from './rewards';

const log = vi.hoisted(() => ({ attempt: vi.fn(), complete: vi.fn(() => 7), announce: vi.fn() }));
vi.mock('../learning', () => ({
  TraceRecorder: class {
    attempt = log.attempt;
    complete = log.complete;
  },
}));
vi.mock('../../lib/streak', () => ({ ActivityDone: log }));

it('adapts guidance and mixes primary colours', () => {
  expect([4, 6, 7, 9, 10, null].map(artBand)).toEqual(['A', 'A', 'B', 'B', 'C', 'B']);
  expect([mix('red', 'yellow'), mix('blue', 'yellow'), mix('blue', 'red')]).toEqual(['orange', 'green', 'purple']);
});

it.each(shippedItems.map((x) => [x.id, x] as const))('%s: every shape can be drawn, needs both passes and pays once', (_, item) => {
  vi.clearAllMocks();
  const round = new ArtRound(item);
  const last = item.strokes.length - 1;
  expect(round.accept(true, 0, 100)).toBe(0);
  for (const practice of [false, true])
    item.strokes.forEach((s, i) => {
      const path = outline(s);
      expect(matchScore(path, [[path[0]]], 'A')).toBe(0);
      const drawn = judge(path, [[...path, path[0]]], 'C', practice);
      expect(drawn).toEqual({ kind: 'done', score: 100 });
      expect(round.accept(practice, i, 100)).toBe(practice && i === last ? 7 : 0);
      expect(round.accept(practice, i, 100)).toBe(0);
    });
  expect(log.attempt).toHaveBeenCalledTimes(item.strokes.length * 2);
  expect(log.complete).toHaveBeenCalledTimes(1);
  expect(log.announce).toHaveBeenCalledTimes(1);
});

it.each(PICTURES.map((p) => [p.id, p] as const))('%s passes every check a new picture must, and is ready to publish', (_, picture) => {
  const { item, problems } = checkPicture(picture, 1, new Set());
  expect(problems).toEqual([]);
  expect(runChecks(newDraft(item!)).filter((c) => !c.ok)).toEqual([]);
  expect(allPass(runChecks(newDraft(item!)))).toBe(true);
});

it('gives every visible area of a picture a colour, once', () => {
  const page = readyToPaint(shippedItems.find((x) => x.id === 'art-elephant')!);
  expect(page).toMatchObject({ id: paintId('art-elephant'), activity: 'color' });
  const areas = labelAreas(page);
  const owned = page.paint!.steps.flatMap((s) => [...stepAreas(areas, s)]);
  expect(new Set(owned).size).toBe(owned.length);
});

it('says what is wrong with a picture, and where', () => {
  const good = PICTURES[0];
  const problem = (change: object) => checkPicture({ ...good, ...change }, 1, new Set()).problems;
  const part = (change: object) => problem({ parts: [good.parts[0], { ...good.parts[1], ...change }] });
  expect(problem({ id: 'My House' })).toEqual([{ id: 'id' }]);
  expect(problem({ title: { en: 'House' } })).toEqual([{ id: 'title' }]);
  expect(problem({ ages: [2, 5] })).toEqual([{ id: 'ages' }]);
  expect(problem({ parts: [] })).toEqual([{ id: 'parts' }]);
  expect(part({ color: 'gold' })).toEqual([{ id: 'color', part: 2 }]);
  expect(part({ shape: { points: [[1, 2]] } })).toEqual([{ id: 'shape', part: 2 }]);
  expect(part({ shape: { rect: [800, 800, 400, 100] } })).toEqual([{ id: 'outside', part: 2 }]);
  expect(part({ shape: { oval: [500, 500, 10, 10] } })).toEqual([{ id: 'small', part: 2 }]);
  // The first shape is covered completely by the second.
  expect(part({ shape: { rect: [100, 100, 800, 800] } })).toEqual([{ id: 'hidden', part: 1 }]);
  expect(checkPicture(good, 2, new Set([good.id])).problems).toEqual([{ id: 'sameId' }]);
  expect(checkPicture(null, 3, new Set()).problems.length).toBeGreaterThan(0);
  expect([readPictures('no'), readPictures('{}'), readPictures('[1]')]).toEqual([null, null, [1]]);
});

it('shows pictures by age, the child’s own first, and files new ones by age', () => {
  expect(byAge(shippedItems, 11).map((g) => [g.ages[0], g.own])).toEqual([[10, true], [4, false], [7, false]]);
  expect(byAge(shippedItems, null).map((g) => g.ages[0])).toEqual([4, 7, 10]);
  const many = Array.from({ length: 90 }, (_, i) => ({ ...shippedItems[i < 85 ? 0 : 3], id: 'x-' + i }));
  expect(collectionsFor(many, new Set(['x-0'])).map((c) => [c.ages[0], c.itemIds.length])).toEqual([[4, 40], [4, 40], [4, 4], [7, 5]]);
});
