import { describe, expect, it } from 'vitest';
import { describeSkillContract, describeActivitySmoke } from '../kit/testing';
import { PICTURES } from '../kit/early/Picture';
import { createMixer } from '../kit/early/mixer';
import course from '../../curriculum/course.json';
import { skill } from '.';
import lines from './lines.json';
import { bank, deck, label, lines as spoken, type Params } from './questions';
import { CVC, ENDS, RHYMES, STARTS, pictureOf } from './words';

describeSkillContract(skill);
describeActivitySmoke(skill);

const seeded = (seed: number) => createMixer(() => (seed = (seed * 16807) % 2147483647) / 2147483647);

describe('Kindergarten English', () => {
  it('teaches 62 lessons in order, with one practice for each of the ten units', () => {
    const refs = course.units.flatMap((u) => u.lessons).filter((id) => id.startsWith('kindergarten-english/'));
    expect(refs).toEqual(skill.lessons.map((l) => 'kindergarten-english/' + l.id));
    const unit: string[] = [];
    let practices = 0;
    for (const lesson of skill.lessons) {
      const q = (lesson.params as Params).question!;
      if (!q.practice) {
        expect(bank[q.mode!][0].kind, q.mode).toBe({ choose: 'tap', build: 'build', count: 'count', place: 'place' }[lesson.activity.split('/')[1]]);
        unit.push(q.mode!);
        continue;
      }
      practices++;
      expect(q.modes).toEqual(unit);
      const round = deck(lesson.params as Params);
      expect(new Set([1, 2, 3, 4, 5].map((i) => round.build(i).mode)).size).toBe(5);
      unit.length = 0;
    }
    expect(practices).toBe(10);
    expect(Object.keys(bank)).toHaveLength(62);
  });

  it('has one right answer, no repeats in a round, and no fixed place for the answer', () => {
    const mixer = seeded(347);
    for (const mode of Object.keys(bank)) {
      expect(bank[mode].length, mode).toBeGreaterThanOrEqual(7);
      const places = new Set<number>();
      for (let n = 0; n < 12; n++) {
        const round = deck({ mode }, mixer);
        const seen = [0, 1, 2, 3].map((i) => round.build(i));
        expect(new Set(seen.map((q) => [q.prompt, q.story, q.subject, q.answer, q.cells].join())).size, mode).toBe(4);
        for (const q of seen) {
          if (q.kind !== 'tap') continue;
          expect(q.choices.filter((c) => c === q.answer), mode).toHaveLength(1);
          expect(new Set(q.choices.map(label)).size, mode).toBe(q.choices.length);
          places.add(q.choices.indexOf(q.answer));
        }
      }
      if (bank[mode][0].kind === 'tap') expect(places.size, mode).toBeGreaterThan(1);
    }
  });

  it('gives tiles that fill every gap, and no spare that would fit too', () => {
    for (const [mode, list] of Object.entries(bank))
      for (const q of list) {
        if (q.kind !== 'build') continue;
        expect(q.cells!.filter((c) => c === null), mode).toHaveLength(q.fill!.length);
        expect(q.others.filter((o) => q.fill!.includes(o)), mode).toEqual([]);
      }
  });

  it('never tells a child the word they are asked to read', () => {
    for (const mode of ['blend', 'readnew', 'reada', 'reade', 'reado', 'readu', 'readi'])
      for (const q of bank[mode]) if (q.subject?.startsWith('@w:')) expect(q.prompt.toLowerCase().split(/\W+/), mode).not.toContain(q.answer);
  });

  it('draws every word and lists every line it says', () => {
    for (const word of [...CVC, ...RHYMES.flat(), ...Object.values(STARTS).flat(), ...Object.values(ENDS).flat()])
      if (!pictureOf(word).startsWith('kit-')) expect(PICTURES.has(pictureOf(word)), word).toBe(true);
    expect(lines).toEqual(spoken());
  });
});
