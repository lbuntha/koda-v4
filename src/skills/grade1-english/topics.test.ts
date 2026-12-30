import { describe, expect, it } from 'vitest';
import { createMixer } from '../kit/early/mixer';
import { PICTURES } from '../kit/early/Picture';
import lessons from './lessons.json';
import { deck, demo, face, make, nameOf, right, same, speech, spoken, topics, units, voiceLines } from './topics';

const all = Object.entries(topics).flatMap(([name, topic]) => topic.rows.map((row, i) => ({ name, topic, row, i })));

describe('Grade 1 English topics', () => {
  it('has sixteen units of seven lessons, each with enough to play again', () => {
    expect(Object.values(units).map(([, list]) => Object.keys(list).length)).toEqual(Array(16).fill(7));
    for (const [name, topic] of Object.entries(topics)) expect(topic.rows.length, name).toBeGreaterThanOrEqual(topic.kind === 'make' ? 7 : 8);
  });
  it('has a picture for every picture', () => {
    const missing = new Set<string>();
    for (const { row } of all)
      for (const card of [...row.cards, ...(row.see ?? []), ...(row.parts?.flat() ?? []), row.scene ?? '']) for (const p of face(card).pictures) if (!PICTURES.has(p)) missing.add(p);
    expect([...missing]).toEqual([]);
  });
  it('can be answered, one way only, from cards that differ', () => {
    const bad: string[] = [];
    for (const { name, topic, row, i } of all) {
      const at = `${name}-${i}`;
      if (topic.kind === 'make') {
        if (!row.parts!.every((p) => new Set(p).size === 3) || row.heads!.length !== row.parts!.length) bad.push(at + ' parts');
        continue;
      }
      if (!row.answer.every((a) => row.cards.includes(a))) bad.push(at + ' answer');
      if (topic.kind !== 'build' && new Set(row.cards).size !== row.cards.length) bad.push(at + ' twice');
      if (topic.kind === 'pick' && (row.cards.length < 2 || new Set(row.cards.map(nameOf)).size !== row.cards.length)) bad.push(at + ' choices');
      if (topic.kind === 'sort' && (row.heads!.length !== row.answer.length || new Set(row.answer).size < 1)) bad.push(at + ' heads');
      if (topic.kind !== 'count' && row.cards.length > 8) bad.push(at + ' too many');
      if (row.cards.some((c) => !c.trim())) bad.push(at + ' empty');
    }
    expect(bad).toEqual([]);
  });
  it("Koda's mistake is a mistake, and a mixed order is never already right", () => {
    for (const { name, topic, i } of all.filter((x) => x.i)) {
      const q = make(name, i, true, createMixer());
      if (topic.kind === 'make') expect(q.fix).toBe(false);
      else {
        expect(right(q, q.initial), q.id).toBe(false);
        expect(q.initial.every(Boolean), q.id).toBe(true);
      }
      if (topic.kind === 'build') expect(same(q.cards.slice(0, q.row.answer.length), q.row.answer), q.id).toBe(false);
    }
  });
  it('gives nothing away: help never names an answer, and reading is not read out', () => {
    for (const { name, topic, row, i } of all) {
      if (topic.kind === 'pick' || topic.letters) {
        const word = row.answer.map(nameOf).join(topic.letters ? '' : ' ').toLowerCase();
        if (word.length > 3) expect(` ${topic.help.toLowerCase().replace(/[^a-z ]/g, ' ')} `, `${name}-${i}`).not.toContain(` ${word} `);
      }
      if (!topic.hear && row.see && !row.say) for (const line of row.see) expect(speech(make(name, i, false, createMixer())), name).not.toContain(line);
    }
  });
  it('puts the right card in every place over time', () => {
    for (const [name, topic] of Object.entries(topics)) {
      if (topic.kind !== 'pick') continue;
      const places = new Set(Array.from({ length: 60 }, (_, k) => { const q = make(name, 1 + (k % (topic.rows.length - 1)), false, createMixer()); return q.cards.indexOf(q.row.answer[0]); }));
      expect(places.size, name).toBeGreaterThan(1);
    }
  });
  it('sends each sorting lesson to every place', () => {
    for (const [name, topic] of Object.entries(topics))
      if (topic.kind === 'sort' && name !== 'power-group') expect(new Set(topic.rows.flatMap((r) => r.answer)), name).toEqual(new Set(topic.rows[0].cards));
  });
  it('keeps a question on retry, brings new ones on replay and mixes five in practice', () => {
    for (const name of Object.keys(topics)) {
      const draw = deck({ topic: name });
      const first = draw(1);
      expect(draw(1)).toBe(first);
      const ids = [first, draw(2), draw(3), draw(1), draw(2), draw(3)].map((q) => q.row);
      expect(new Set(ids).size, name).toBe(6);
      expect(ids).not.toContain(demo(name).row);
    }
    for (const lesson of lessons.lessons.filter((l) => l.params.question.practice && l.activity.endsWith('topics'))) {
      const draw = deck(lesson.params as never);
      expect(new Set([1, 2, 3, 4, 5].map((i) => draw(i).name)).size, lesson.id).toBe(5);
    }
  });
  it('lists every spoken line once', () => {
    const list = voiceLines().map((l) => l.text);
    expect(new Set(list).size).toBe(list.length);
    for (const line of list) expect(line, line).not.toMatch(/undefined|\*|\||_/);
    expect(list).toContain(spoken('*goat'));
  });
});
