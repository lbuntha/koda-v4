import { describe, it, expect } from 'vitest';
import { describeActivitySmoke, describeSkillContract } from '../kit/testing';
import { createMixer } from '../kit/early/mixer';
import { PICTURES } from '../kit/early/Picture';
import en from './locales/en.json';
import km from './locales/km.json';
import { skill } from '.';
import { explore, picture, drawn, piece, seedsOf, topics, units } from './explore';
import { motion, scene, seeds, question, deck, testing, distance, samples, matches, voiceLines } from './questions';
import { cardsFor, isTopic, listed, modes, named, seedsFor } from './questions';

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
    const draw = deck({ practice: true, modes: [...motion] });
    const cards = [1, 2, 3, 4, 5].map((i) => draw(i));
    expect(new Set(cards.map((q) => q.mode)).size).toBe(5);
    expect(cards.every((q) => !q.trial && !q.fix)).toBe(true);
  });
  it('gives a repairable example for each item, including valid moves on the grid', () => {
    for (const mode of motion)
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
      expect(lines.length).toBeLessThan(600);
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
      for (const mode of motion) {
        const s = scene(mode, seed);
        expect(PICTURES.has(s.toy)).toBe(true);
      }
    }
  });
});

describe('Science Explorers topics', () => {
  const every = topics.flatMap((topic) => seedsOf(topic).map((seed) => ({ topic, seed, s: scene(topic, seed) })));
  it('gives every topic a lesson, in units of six with one practice', () => {
    const asked = skill.lessons.map((l) => (l.params as { question: { mode?: string; modes?: string[] } }).question);
    expect(asked.flatMap((q) => q.mode ?? [])).toEqual([...modes]);
    expect(asked.flatMap((q) => (q.modes ? [q.modes] : []))).toEqual([[...motion], ...Object.values(units)]);
    expect(skill.lessons.map((l) => (l.params as { level: number }).level)).toEqual(skill.lessons.map((_, i) => i + 1));
  });
  it('can always be answered, from cards that are all different and all have a name and a picture', () => {
    for (const { s } of every) {
      expect(matches(s, s.target)).toBe(true);
      if (s.sheet!.kind !== 'cell')
        s.target.forEach((n, i) => {
          const cards = cardsFor(s, i);
          expect(cards[n]).toBeTruthy();
          expect(new Set(cards).size).toBe(cards.length);
          for (const card of cards) {
            expect(named(s, card)).not.toContain('skills.');
            const art = s.choices.includes(card) || drawn(card) ? null : picture(card);
            if (art) expect(PICTURES.has(art), art).toBe(true);
          }
        });
    }
  });
  it('shows one mistake of Koda that can be seen and put right', () => {
    for (const { topic, s } of every) {
      const q = question(s, true);
      expect(matches(s, q.initial), topic).toBe(false);
      expect(q.initial.length).toBe(s.target.length);
      if (listed(s)) expect(question(s).initial).toEqual([]);
    }
  });
  it('never leans on one answer, and has enough new questions for a round', () => {
    for (const topic of topics) {
      const mine = every.filter((e) => e.topic === topic);
      expect(seedsFor(topic).length, topic).toBeGreaterThanOrEqual(testing(topic) ? 6 : 5);
      const counts = new Map<string, number>();
      for (const { s } of mine) counts.set(s.target.join(), (counts.get(s.target.join()) ?? 0) + 1);
      expect(Math.max(...counts.values()), topic).toBeLessThanOrEqual(mine.length * 0.6);
    }
  });
  it('compares what the picture shows', () => {
    const more = /-(hotter|first|higher|better|longer|wetter|farther|safer)$/;
    for (const { topic, s } of every) {
      if (!['thermo', 'melt', 'rice', 'grow', 'longer', 'wet', 'ramp', 'drop'].includes(topic)) continue;
      let [a, b] = s.values;
      if (topic === 'longer') [a, b] = [s.values[1] - s.values[0], s.values[3] - s.values[2]];
      if (topic === 'wet') [a, b] = [0, 5].map((i) => s.values.slice(i, i + 5).filter((d) => d === 2).length);
      const wanted = more.test(s.ask[0]) ? Math.max(a, b) : Math.min(a, b);
      expect(s.target[0], topic + s.seed).toBe(a === b ? 2 : [a, b].indexOf(wanted));
    }
  });
  it('keeps every track joined, every beam straight and every design inside its limit', () => {
    for (const seed of seedsOf('track')) {
      const s = explore('track', seed);
      s.target.forEach((n, i) => expect(s.cards![i][n]).toBe('track-' + piece(s.values!, 1 + i * 2)));
      s.values!.slice(1).forEach((c, i) => {
        const from = s.values![i];
        expect(Math.abs((c % 3) - (from % 3)) + Math.abs(Math.floor(c / 3) - Math.floor(from / 3))).toBe(1);
      });
    }
    for (const seed of seedsOf('beam')) {
      const [a, b, c] = explore('beam', seed).values!;
      expect(a + c).toBe(2 * b);
    }
    for (const seed of seedsOf('goal')) {
      const [limit, ...d] = explore('goal', seed).values!;
      expect([0, 1, 2].filter((i) => d[i * 2] <= limit && d[i * 2 + 1])).toEqual(explore('goal', seed).target);
    }
    for (const seed of seedsOf('retest')) {
      const { values: v, target } = explore('retest', seed);
      const fair = [0, 1, 2].filter((i) => {
        const [h, toy, n] = v!.slice(3 + i * 3);
        return h === v![0] && toy === v![1] && n !== v![2];
      });
      expect(fair).toEqual(target);
    }
  });
  it('only calls a mode a topic when it is one', () => {
    expect(modes.filter(isTopic)).toEqual(topics);
  });
});
