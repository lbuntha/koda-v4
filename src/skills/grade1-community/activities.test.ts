import { describe, expect, it } from 'vitest';
import '../kit/i18n';
import { createMixer } from '../kit/early/mixer';
import { PICTURES } from '../kit/early/Picture';
import {
  art,
  bank,
  board,
  buildDeck,
  direction,
  inventory,
  matches,
  rows,
  task,
  tray,
} from './activities';
import lessons from './lessons.json';
import en from './locales/en.json';
import km from './locales/km.json';
describe('World Explorers units 2–11', () => {
  it('has bilingual prompts, pictures and at least five fresh examples per topic', () => {
    expect(Object.keys(bank)).toHaveLength(60);
    expect(lessons.lessons).toHaveLength(77);
    for (const name of Object.values(art))
      expect(PICTURES.has(name), name).toBe(true);
    for (const lang of ['en', 'km'])
      for (const line of inventory(lang)) {
        expect(line.text).toBeTruthy();
        expect(line.text).not.toContain('skills.');
      }
    for (const [topic, cases] of Object.entries(bank)) {
      expect(cases.length).toBeGreaterThanOrEqual(6);
      cases.forEach((_, i) => {
        const q = task(topic, i, true);
        expect(matches(q, q.target), q.id).toBe(true);
        expect(matches(q, q.initial), q.id).toBe(false);
        if (!board(q) && !q.amount)
          expect(q.options).toEqual(expect.arrayContaining(q.target));
        for (const key of [
          q.ask,
          q.tip,
          ...rows(q).flat(),
          ...q.options,
          ...q.days,
        ]) {
          expect(en.explore).toHaveProperty(key);
          expect(km.explore).toHaveProperty(key);
        }
        if (q.kind === 'votes')
          expect(q.scene.slice(1).filter((v) => v === q.scene[0])).toHaveLength(
            Number(q.target[0].slice(1)),
          );
      });
    }
  });
  it('allows alternate routes and baskets, rejects a jump and overspending', () => {
    const q = task('c02-06', 1);
    expect(matches(q, ['3', '0', '3', '4', '5', '2'])).toBe(true);
    expect(matches(q, ['1', '2'])).toBe(false);
    const budget = task('c07-06', 1);
    expect(matches(budget, ['banana', 'book'])).toBe(true);
    expect(matches(budget, ['banana', 'ball'])).toBe(false);
  });
  it('asks for one answer or for a tray, never one when it wants the other', () => {
    for (const topic in bank) {
      const q = task(topic, 1);
      if (['order', 'two'].includes(direction(q)))
        expect(tray(q), topic).toBe(true);
      if (direction(q) === 'choose') expect(q.target, topic).toHaveLength(1);
      if (q.kind === 'change')
        expect(
          q.scene.filter(
            (k) => k === q.options.find((o) => !q.target.includes(o)),
          ),
        ).toHaveLength(2);
    }
  });
  it('reserves the demonstration, offers repair, and mixes independent practice', () => {
    const mix = createMixer(() => 0);
    for (const topic in bank) {
      const draw = buildDeck({ topic }, mix);
      const items = [1, 2, 3].map(draw);
      expect(items.map((q) => q.fix)).toEqual([false, false, true]);
      expect(new Set(items.map((q) => q.id.split('-')[2]))).toEqual(
        new Set(['1', '2', '3']),
      );
    }
    for (let u = 2; u <= 11; u++) {
      const topics = Object.keys(bank).filter((k) =>
        k.startsWith('c' + String(u).padStart(2, '0') + '-'),
      );
      const draw = buildDeck({ topics, practice: true }, mix);
      const items = [1, 2, 3, 4, 5].map(draw);
      expect(items.every((q) => !q.fix)).toBe(true);
      expect(new Set(items.map((q) => q.topic)).size).toBe(5);
      expect(items[4].topic).toBe(topics[5]);
      expect(items.map((q) => q.topic)).not.toContain(draw(1).topic);
    }
  });
});
