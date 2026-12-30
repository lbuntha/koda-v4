import { describe, it, expect } from 'vitest';
import { describeActivitySmoke, describeSkillContract } from '../kit/testing';
import { createMixer } from '../kit/early/mixer';
import { PICTURES } from '../kit/early/Picture';
import en from './locales/en.json';
import km from './locales/km.json';
import { skill } from '.';
import { modes, scene, seeds, question, deck, testing, distance, samples, matches, voiceLines } from './questions';

describeSkillContract(skill);
describeActivitySmoke(skill);
describe('Grade 1 Science Explorers', () => {
  it('uses new trials and scored examples, then one mistake on the third question', () => {
    for (const mode of modes) {
      const draw = deck(
        { mode },
        createMixer(() => 0),
      );
      const cards = [draw(1), draw(2), draw(3)];
      expect(cards.map((q) => q.fix)).toEqual([false, false, true]);
      const ids = cards.flatMap((q) => (q.trial ? [q.main.seed, q.trial.seed] : [q.main.seed]));
      expect(ids).not.toContain(0);
      expect(new Set(ids).size).toEqual(testing(mode) ? 6 : 3);
    }
  });
  it('mixes five unique objectives without a demo or accidental scored trial', () => {
    const draw = deck({ practice: true, modes: [...modes] });
    const cards = [1, 2, 3, 4, 5].map((i) => draw(i));
    expect(new Set(cards.map((q) => q.mode)).size).toBe(5);
    expect(cards.every((q) => !q.trial && !q.fix)).toBe(true);
  });
  it('gives a repairable example for each item, including valid moves on the grid', () => {
    for (const mode of modes)
      for (const seed of seeds) {
        const s = scene(mode, seed);
        const q = question(s, true);
        expect(q.initial.filter((x, i) => x !== s.target[i])).toHaveLength(1);
        expect(q.initial.every((x) => x >= 0)).toBe(true);
        expect(matches(s, s.target)).toBe(true);
        expect(matches(s, q.initial)).toBe(false);
        if (mode === 'path')
          for (const path of [q.initial, s.target]) {
            const route = [s.values[0], ...path];
            expect(new Set(route).size).toBe(route.length);
            path.forEach((v, i) =>
              expect(Math.abs((v % 3) - (route[i] % 3)) + Math.abs(Math.floor(v / 3) - Math.floor(route[i] / 3))).toBe(
                1,
              ),
            );
          }
      }
  });
  it('uses stopping distances consistent with each prediction and honors ties', () => {
    for (const seed of seeds) {
      const s = scene('force', seed);
      const [a, b] = s.values.map((f) => distance(f));
      expect(s.target[0]).toEqual(a === b ? 2 : Number(s.ask.includes('ask.farther') ? b > a : b < a));
      for (const f of s.values) {
        expect(distance(f, 0)).toBe(0);
        expect(distance(f, 1)).toBeCloseTo((f - 1) / 2);
        expect(distance(f, f + 1)).toBeCloseTo(distance(f));
        expect(10 + 18 * distance(f)).toBeLessThan(90);
      }
    }
  });
  it('says every line in English and Khmer, from short parts that are recorded once', () => {
    for (const lang of ['en', 'km']) {
      const lines = voiceLines(lang);
      expect(lines.length).toBeLessThan(70);
      expect(lines.every(({ text }) => text && !text.includes('skills.'))).toBe(true);
      if (lang === 'km')
        expect(lines.every(({ text }) => /[\u1780-\u17ff]/.test(text) && !/[a-z]/i.test(text))).toBe(true);
    }
    const keys = (tree: object): string[] =>
      Object.entries(tree).flatMap(([k, v]) => (typeof v === 'string' ? [k] : keys(v).map((x) => k + '.' + x)));
    const { lessons: translated, ...own } = km;
    expect(keys(own).sort()).toEqual(keys(en).sort());
    expect(Object.keys(translated).sort()).toEqual(skill.lessons.map((l) => l.id).sort());
  });
  it('compares the facing ends after the turn, and uses real art and Studio prompts', () => {
    for (const picture of samples) expect(PICTURES.has(picture)).toBe(true);
    for (const seed of seeds) {
      const poles = scene('poles', seed);
      expect(poles.values[0]).not.toBe(poles.values[1]);
      poles.values.forEach((n, i) => {
        const left = ['NS', 'SN'][n >> 1],
          rightAfter = ['SN', 'NS'][n % 2];
        expect(poles.target[i]).toBe(Number(left[1] === rightAfter[0]));
      });
      for (const mode of modes) {
        const s = scene(mode, seed);
        expect(PICTURES.has(s.toy)).toBe(true);
      }
    }
  });
});
