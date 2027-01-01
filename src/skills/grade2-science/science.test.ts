import { describe, it, expect } from 'vitest';
import { describeSkillContract, describeActivitySmoke, describeSkillLocales } from '../kit/testing';
import { skill } from '.';
import { deck } from './round';
import { correct } from './Science';
import lessons from './lessons.json';
import course from '../../curriculum/course.json';
import { picturesOf } from './pictures';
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
  it('teaches the facts the right way round', () => {
    const winner = (mode: string) => {
      const { names, results } = deck({ mode, seed: 'facts' })(4).trial!;
      return names[results.indexOf(Math.max(...results))];
    };
    expect(winner('s02-04')).toBe('Thin paper');
    expect(winner('s14-02')).toBe('Cardboard');
    expect(winner('s14-04')).toBe('White card');
    expect(winner('s07-03')).toBe('Enough water');
    expect(winner('s16-02')).toBe('Ice cold');
  });
  it('never leaves a stage out of a journey', () => {
    for (const mode of ['s08-01', 's08-02', 's12-06', 's15-04', 's15-06', 's16-03']) {
      const draw = deck({ mode, seed: 'journey' });
      const cards = [0, 1, 2, 3, 4, 5].map((i) => draw(i));
      expect(cards.some((q) => q.gap) && cards.some((q) => q.ordered), mode).toBe(true);
      for (const q of cards) expect(q.gap ? q.choices.length : q.solution.length, mode).toBe(q.gap ? 3 : 5);
    }
  });
  it('shows a picture on every answer or on none', () => {
    expect(picturesOf('s06-03', ['egg', 'tadpole', 'frog'])).toEqual(['frog-eggs', 'tadpole', 'frog']);
    expect(picturesOf('s01-02', ['ruler', 'clock'])).toBeUndefined();
  });
  it('keeps drawn amounts small enough to count', () => {
    for (const mode of ['s01-04', 's02-05', 's02-06', 's11-06', 's16-06']) {
      for (let seed = 0; seed < 20; seed++) {
        const q = deck({ mode, seed: 'count' + seed })(2);
        const amounts = [...q.rows.slice(q.kind === 'read' || q.kind === 'limit' ? 1 : 0).flatMap((r) => r.slice(q.kind === 'read' ? 0 : 1)), ...q.diagram];
        expect(Math.max(...amounts.map(Number)), mode).toBeLessThanOrEqual(13);
      }
    }
  });
});
