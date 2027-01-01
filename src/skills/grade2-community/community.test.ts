import { describe, it, expect } from 'vitest';
import { describeSkillContract, describeActivitySmoke, describeSkillLocales } from '../kit/testing';
import { skill } from '.';
import { picturesOf } from './pictures';
import { deck } from './round';
import { correct, solution } from './Atlas';
import lessons from './lessons.json';

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales('grade2-community', { complete: ['km'] });

describe('Grade 2 World Explorers', () => {
  it('has a solvable model and a complete round for each lesson and practice', () => {
    expect(lessons.lessons).toHaveLength(112);
    for (const lesson of lessons.lessons) {
      const params = lesson.params.question;
      const make = deck({ ...params, seed: 'atlas' });
      for (let index = 0; index <= params.questionsPerRound; index++) {
        const q = make(index);
        const demo = solution(q);
        expect(correct(q, demo), q.id).toBe(true);
        expect(correct(q, { picks: [], digits: [], path: [], first: [] }), q.id).toBe(false);
        for (const choice of demo.picks) expect(q.options, q.id).toContain(choice);
      }
    }
  });
  it('makes change with whole notes and keeps prices at or above 500 riel', () => {
    const make = deck({ mode: 'c07-02', seed: 'shop' });
    const changes = new Set<number>();
    for (let i = 1; i <= 10; i++) {
      const q = make(i);
      const amounts = q.rows.map((row) => Number(row[1].replace(/[^0-9]/g, '')));
      const paid = Number(q.clue.replace(/[^0-9]/g, ''));
      expect(Math.min(...amounts)).toBeGreaterThanOrEqual(500);
      expect(Math.max(...amounts)).toBeLessThanOrEqual(paid);
      const change = paid - Math.min(...amounts);
      expect(change % 100).toBe(0);
      expect(q.values).toEqual([change]);
      changes.add(change);
    }
    expect([...changes].some((change) => change % 500 !== 0)).toBe(true);
  });
  it('never ships goods through a port in Laos', () => {
    for (let seed = 0; seed < 30; seed++) {
      const [seller, port, buyer] = deck({ mode: 'c14-05', seed: 'trade' + seed })(1).answer;
      expect(port).not.toBe('Laos');
      expect(new Set([seller, port, buyer]).size).toBe(3);
    }
  });
  it('asks for the continent without naming the numbers', () => {
    expect(deck({ mode: 'c14-01', seed: 'map' })(1).rows).toEqual([]);
    expect(deck({ mode: 'c02-05', seed: 'map' })(1).rows).toHaveLength(3);
  });
  it('shows a picture on every answer or on none', () => {
    expect(picturesOf(['School', 'Farm'])).toEqual(['school', 'farm']);
    expect(picturesOf(['School', 'Bridge'])).toBeUndefined();
  });
});
