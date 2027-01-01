import { describe, it, expect } from 'vitest';
import { describeSkillContract, describeActivitySmoke, describeSkillLocales } from '../kit/testing';
import { skill } from '.';
import { correct, example } from './Science';
import { deck } from './round';
import lessons from './lessons.json';
import course from '../../curriculum/course.json';
import { easierRef } from '../../curriculum/ladder';

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales('grade3-science', { complete: ['km'] });
describe('Grade 3 science', () => {
  it('registers every lesson and connects fair tests to Grade 2', () => {
    const refs = course.units.flatMap((u) => u.lessons).filter((v) => v.startsWith('grade3-science/'));
    expect(refs).toHaveLength(72);
    expect(refs).toEqual(lessons.lessons.map((x) => 'grade3-science/' + x.id));
    expect(easierRef('grade3-science', 's02-03')).toBe('grade2-science/s05-04');
  });
  it('has reachable keys and independent practice transfers', () => {
    for (const { params } of lessons.lessons) {
      const setup = params.question;
      for (const paper of [true, false]) {
        const draw = deck({ ...params, seed: 'lab' }, paper);
        for (let i = 0; i <= setup.questionsPerRound; i++) {
          const q = draw(i);
          expect(q.solution.length, q.topic).toBeGreaterThan(0);
          if (!q.numeric)
            expect(
              q.solution.every((v) => q.choices.includes(v)),
              q.topic,
            ).toBe(true);
          expect(new Set(q.choices).size).toBe(q.choices.length);
          expect(correct(q, example(q, true)), q.topic).toBe(true);
          expect(correct(q, example(q, false)), q.topic).toBe(false);
          if (setup.practice && i > 0)
            expect(i === 8 ? q.topic === setup.mode : setup.modes?.includes(q.topic)).toBe(true);
        }
      }
    }
  });
  it('uses all three observations, allows changing a prediction and rejects mismatched evidence', () => {
    const draw = deck({ mode: 's02-03', seed: 'repeat' });
    const seen = new Set<number>();
    for (let i = 1; i <= 5; i++) {
      const q = draw(i),
        demo = example(q, true);
      const [a, b] = q.trial!.samples.map((values) => values.slice(0, 3).reduce((sum, v) => sum + v, 0));
      const key = a > b ? 0 : a < b ? 1 : 2;
      seen.add(key);
      expect(q.solution).toEqual([q.choices[key]]);
      expect(correct(q, { ...demo, guess: 'B', again: 'A', proof: [2, 2] })).toBe(true);
      for (const changes of [
        { proof: [0, 2] },
        { again: undefined },
        { run: 3 },
        { height: demo.height + 1 },
      ]) {
        expect(correct(q, { ...demo, ...changes })).toBe(false);
      }
    }
    expect(seen.size).toBe(3);
  });
});
