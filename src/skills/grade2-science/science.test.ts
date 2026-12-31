import { describe, it, expect } from 'vitest';
import { describeSkillContract, describeActivitySmoke, describeSkillLocales } from '../kit/testing';
import { skill } from '.';
import { deck } from './round';
import { correct } from './Science';
import lessons from './lessons.json';
import course from '../../curriculum/course.json';
import { easierRef } from '../../curriculum/ladder';

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales('grade2-science', { complete: ['km'] });

describe('Science Explorers • Grade 2', () => {
  it('registers the course in order with the design project last', () => {
    const refs = course.units.flatMap((u) => u.lessons).filter((r) => r.startsWith('grade2-science/'));
    expect(refs).toEqual(lessons.lessons.map((l) => 'grade2-science/' + l.id));
    expect(new Set(refs).size).toBe(112);
    expect(refs.at(-1)).toBe('grade2-science/s13-practice');
    expect(easierRef('grade2-science', 's02-03')).toBe('grade1-science/soaks-more');
  });
  it('keeps every answer reachable on a seeded board and a worksheet', () => {
    for (const { params } of lessons.lessons) {
      const q = params.question;
      for (const paper of [false, true]) {
        const draw = deck({ ...params, seed: 'science' }, paper);
        for (let i = 0; i <= q.questionsPerRound; i++) {
          const card = draw(i);
          expect(card.solution.length).toBeGreaterThan(0);
          if (!card.numeric) expect(card.solution.every((v) => card.choices.includes(v))).toBe(true);
          if (q.practice && i === 8) expect(card.topic).toBe(q.mode);
          expect(
            correct(card, {
              picks: card.solution,
              ran: true,
              proof: card.trial?.evidence,
              prediction: 'B',
              replay: 0,
            }),
          ).toBe(true);
        }
      }
    }
  });
  it('allows either first guess and requires evidence on a repeat', () => {
    const q = deck({ mode: 's02-03', seed: 'water' })(4);
    const w = { picks: q.solution, ran: true, proof: q.trial!.evidence, replay: 0 };
    for (const guess of ['A', 'B']) expect(correct(q, { ...w, guess })).toBe(true);
    expect(correct(q, { ...w, ran: false })).toBe(false);
    expect(correct(q, { ...w, proof: 1 - w.proof })).toBe(false);
  });
});
