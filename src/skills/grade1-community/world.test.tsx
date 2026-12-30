import { describe, it, expect } from 'vitest';
import { describeActivitySmoke, describeSkillContract } from '../kit/testing';
import { createMixer } from '../kit/early/mixer';
import { PICTURES } from '../kit/early/Picture';
import en from './locales/en.json';
import km from './locales/km.json';
import { skill } from '.';
import {
  make,
  deck,
  modes,
  seeds,
  correct,
  neighbor,
  shapes,
  voiceLines,
} from './questions';
describeSkillContract(skill);
describeActivitySmoke(skill);
describe('World Explorers garden maps', () => {
  it('offers fresh examples, then an editable mistake', () => {
    for (const mode of modes) {
      const draw = deck(
        { mode },
        createMixer(() => 0),
      );
      const round = [draw(1), draw(2), draw(3)];
      expect(round.map((q) => q.fix)).toEqual([false, false, true]);
      expect(new Set(round.map((q) => q.id.split('-')[1])).size).toBe(3);
      for (const seed of seeds) {
        const q = make(mode, seed, true);
        expect(correct(q, q.initial)).toBe(false);
        expect(correct(q, q.target)).toBe(true);
        expect(q.initial.filter((v, i) => v !== q.target[i])).toHaveLength(1);
        for (const name of [...q.tiles, ...q.clues, ...q.legend])
          if (name && !shapes.includes(name))
            expect(PICTURES.has(name), name).toBe(true);
        if (mode === 'key') {
          const symbol = shapes[q.legend.indexOf(q.clues[0])];
          expect(q.tiles.flatMap((s, i) => (s === symbol ? [i] : []))).toEqual(
            [...q.target].sort(),
          );
        }
        if (mode === 'between' || mode === 'side')
          expect(q.tiles[q.target[0]]).toBe('');
      }
    }
  });
  it('ends independent practice with a route and accepts more than one solution', () => {
    const draw = deck(
      { practice: true },
      createMixer(() => 0),
    );
    const items = [1, 2, 3, 4, 5].map(draw);
    expect(new Set(items.map((q) => q.mode)).size).toBe(5);
    expect(items.every((q) => !q.fix)).toBe(true);
    expect(items[4].mode).toBe('detour');
    const q = make('detour', 1);
    expect(correct(q, [1, 2, 5, 8])).toBe(true);
    expect(correct(q, [3, 6, 7, 8])).toBe(true);
    expect(correct(q, [3, 4, 5, 8])).toBe(false);
    expect(correct(q, [8])).toBe(false);
    expect(neighbor(2, 3)).toBe(false);
  });
  it('says every line in English and Khmer, from short parts that are recorded once', () => {
    for (const lang of ['en', 'km']) {
      const lines = voiceLines(lang);
      expect(lines.length).toBeLessThan(70);
      expect(lines.every(({ text }) => text && !text.includes('skills.'))).toBe(
        true,
      );
      if (lang === 'km')
        expect(
          lines.every(
            ({ text }) => /[\u1780-\u17ff]/.test(text) && !/[a-z]/i.test(text),
          ),
        ).toBe(true);
    }
    const keys = (tree: object): string[] =>
      Object.entries(tree).flatMap(([k, v]) =>
        typeof v === 'string' ? [k] : keys(v).map((x) => k + '.' + x),
      );
    const { lessons: translated, ...own } = km;
    expect(keys(own).sort()).toEqual(keys(en).sort());
    expect(Object.keys(translated).sort()).toEqual(
      skill.lessons.map((l) => l.id).sort(),
    );
  });
});
