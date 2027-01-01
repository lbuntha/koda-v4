import { describe, it, expect } from 'vitest';
import {
  describeSkillContract,
  describeSkillLocales,
  describeActivitySmoke,
} from '../kit/testing';
import { PICTURES } from '../kit/early/Picture';
import { skill } from '.';
import {
  canClear,
  clashes,
  deal,
  levels,
  slipsAllowed,
  tail,
  waits,
  move,
  groups,
  type Deal,
} from './internal/rules';
import en from './locales/en.json';
import km from './locales/km.json';
import { voiceLines } from './internal/voiceLines';
describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales('category-sort', { complete: ['km'] });
describe('Category Sort', () => {
  it('gives each object one home, a picture, and a name in both languages', () => {
    const ids = Object.values(groups).flat();
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      expect(
        PICTURES.has(id) || ['onion', 'eggplant', 'broccoli'].includes(id),
        id,
      ).toBe(true);
      expect(en[id]).toBeTruthy();
      expect(km[id]).toBeTruthy();
    }
    for (const lang of ['en', 'km'])
      expect(voiceLines(lang).every((v) => !v.text.startsWith('skills.'))).toBe(
        true,
      );
  });
  it('deals boards that can be cleared, and that need planning where a folder starts closed', () => {
    expect(levels).toHaveLength(skill.lessons.length);
    levels.forEach((level, stage) => {
      for (let n = 0; n < 24; n++) {
        const b = deal(stage, (n % 3) + 1, 'class' + n);
        expect(deal(stage, (n % 3) + 1, 'class' + n)).toEqual(b);
        expect(b.columns.flat()).toHaveLength(level.count * level.folders);
        expect(new Set(b.folders).size).toBe(level.folders);
        expect(b.open, `level ${stage + 1}`).toBe(level.open);
        const [fewest, most] = level.waits ?? [0, 0];
        expect(waits(b), `level ${stage + 1}`).toBeGreaterThanOrEqual(fewest);
        expect(waits(b), `level ${stage + 1}`).toBeLessThanOrEqual(most);
      }
    });
  });
  it('never shows two groups that share an object', () => {
    levels.forEach((_, stage) => {
      for (let n = 0; n < 40; n++) {
        const { folders } = deal(stage, (n % 3) + 1, 'pair' + n);
        for (const pair of clashes)
          expect(
            pair.every((g) => folders.includes(g)),
            pair.join(),
          ).toBe(false);
      }
    });
  });
  it('brings new boards on a replay', () => {
    levels.forEach((_, stage) => {
      const boards = Array.from({ length: 12 }, (_, n) =>
        deal(stage, 1, 'again' + n)
          .columns.flat()
          .map((c) => c.id)
          .sort()
          .join(),
      );
      expect(new Set(boards).size, `level ${stage + 1}`).toBeGreaterThan(8);
    });
  });
  it('keeps a closed folder closed without calling it a mistake, and sees a dead end', () => {
    const fruit = (id: string) => ({
      id,
      group: 'fruit' as const,
      word: false,
    });
    const bed = (id: string) => ({
      id,
      group: 'furniture' as const,
      word: false,
    });
    const board: Deal = {
      linked: true,
      folders: ['fruit', 'furniture'],
      count: 2,
      open: 1,
      columns: [
        [fruit('apple'), bed('chair')],
        [fruit('mango'), bed('bed')],
      ],
    };
    expect(move(board, 'chair', { folder: 'furniture' })).toBe('closed');
    expect(canClear(board)).toBe(true);
    expect(
      canClear({
        ...board,
        columns: [
          [fruit('apple'), bed('chair')],
          [bed('bed'), fruit('mango')],
        ],
      }),
    ).toBe(true);
    const shut: Deal = {
      ...board,
      folders: ['fruit', 'furniture', 'sea'],
      columns: [
        [fruit('apple'), bed('chair')],
        [fruit('mango'), { id: 'crab', group: 'sea', word: false }],
      ],
    };
    expect(canClear(shut)).toBe(false);
  });
  it('forgives one slip in eight cards', () => {
    expect(
      levels.map((_, stage) => slipsAllowed(deal(stage, 1, 'slip'))),
    ).toEqual([0, 1, 1, 1, 2, 2, 1, 1, 1, 2, 2, 2]);
  });
  it('moves a linked stack as one and preserves the original board for undo', () => {
    const board: Deal = {
      linked: true,
      folders: ['fruit', 'furniture'],
      count: 2,
      open: 2,
      columns: [
        [
          { id: 'chair', group: 'furniture', word: true },
          { id: 'banana', group: 'fruit', word: false },
        ],
        [
          { id: 'bed', group: 'furniture', word: true },
          { id: 'apple', group: 'fruit', word: false },
        ],
      ],
    };
    expect(move(board, 'chair', { folder: 'furniture' })).toBe('mixed');
    expect(move(board, 'apple', { folder: 'furniture' })).toBe('wrong');
    const joined = move(board, 'banana', { column: 1 });
    if (typeof joined === 'string') throw Error(joined);
    expect(tail(joined, 'apple')).toHaveLength(2);
    expect(move(joined, 'apple', { folder: 'fruit' })).toMatchObject({
      columns: [[{ id: 'chair' }], [{ id: 'bed' }]],
    });
    expect(board.columns[0]).toHaveLength(2);
  });
});
