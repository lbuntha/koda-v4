import { describe, it, expect } from 'vitest';
import { describeSkillContract, describeSkillLocales, describeActivitySmoke } from '../kit/testing';
import { PICTURES } from '../kit/early/Picture';
import { skill } from '.';
import { deal, levels, tail, move, groups, type Deal } from './internal/rules';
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
      expect(PICTURES.has(id) || ['onion', 'eggplant', 'broccoli'].includes(id), id).toBe(true);
      expect(en[id]).toBeTruthy();
      expect(km[id]).toBeTruthy();
    }
    for (const lang of ['en', 'km'])
      expect(voiceLines(lang).every((v) => !v.text.startsWith('skills.'))).toBe(true);
  });
  it('allows every seeded board to be cleared without guessing or shuffling', () => {
    expect(levels).toHaveLength(skill.lessons.length);
    levels.forEach((level, stage) =>
      level.sets.forEach((_, i) => {
        let b = deal(stage, i + 1, 'class');
        expect(deal(stage, i + 1, 'class')).toEqual(b);
        expect(b.columns.flat()).toHaveLength(b.count * b.folders.length);
        for (const col of b.columns)
          for (const card of col.slice().reverse()) {
            const next = move(b, card.id, { folder: card.group });
            if (typeof next === 'string') throw Error(next);
            b = next;
          }
        expect(b.columns.flat()).toEqual([]);
      }),
    );
  });
  it('moves a linked stack as one and preserves the original board for undo', () => {
    const board: Deal = {
      linked: true,
      folders: ['fruit', 'furniture'],
      count: 2,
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
