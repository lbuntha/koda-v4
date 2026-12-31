import { describe, expect, it } from 'vitest';
import { describeSkillContract, describeSkillLocales, describeActivitySmoke } from '../kit/testing';
import { skill, voiceLines } from '.';
import { bank, blank, correct, deck, initial, ready, solution, type Params, type Question } from './round';
import { challenges } from './challenges';
import { evidence } from './evidence';
import { easierRef } from '../../curriculum/ladder';
import course from '../../curriculum/course.json';

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales('grade2-english', {
  complete: ['km'],
  source: { dir: 'src/skills/grade2-english', helper: 'tx' },
});

describe('Grade 2 English', () => {
  it('files six lessons and one independent practice in each unit', () => {
    const refs = course.units.flatMap((u) => u.lessons).filter((ref) => ref.startsWith('grade2-english/'));
    expect(refs).toEqual(skill.lessons.map((l) => 'grade2-english/' + l.id));
    expect(new Set(skill.lessons.map((l) => l.conceptKey)).size).toBe(126);
    expect(Object.keys(bank)).toHaveLength(108);
    for (const topic of Object.keys(bank))
      expect(easierRef('grade2-english', topic)).toMatch(/^grade1-english\//);
  });
  it('keeps all authored answers reachable through distinct controls', () => {
    for (const [topic, cards] of Object.entries({ ...bank, ...challenges })) {
      for (const card of cards) {
        const q: Question = {
          ...card,
          topic,
          source: topic,
          challenge: false,
          repair: false,
          taskKind: topic,
          id: topic,
        };
        expect(ready(q, blank())).toBe(false);
        expect(q.answer.every(Boolean)).toBe(true);
        expect(correct(q, solution(q))).toBe(true);
        expect(new Set(q.choices).size).toBe(q.choices.length);
        for (const part of solution(q).selected) expect(q.choices).toContain(part);
      }
    }
  });
  it('never repeats a case within a teaching round and keeps a seeded practice stable', () => {
    for (const l of skill.lessons) {
      const p = l.params as Params;
      const build = deck(p);
      const cards = Array.from({ length: p.question!.questionsPerRound! }, (_, i) => build(i + 1));
      expect(new Set(cards.map((q) => q.source)).size, l.id).toBe(cards.length);
      for (const q of cards) expect(correct(q, initial(q))).toBe(false);
      if (!p.question?.practice) continue;
      expect(cards).toHaveLength(8);
      expect(cards[7].challenge).toBe(true);
      expect(cards.some((q) => q.repair)).toBe(false);
      const race = () => {
        const next = deck({ ...p, seed: 'same-room' });
        return cards.map((_, i) => next(i + 1));
      };
      expect(race()).toEqual(race());
    }
  });
  it('requires both details, in either order, with no credit for duplicates', () => {
    const q = { ...deck({ mode: 'e09-03' })(1), ...evidence[1] };
    const answer = solution(q);
    expect(correct(q, { ...answer, selected: [...answer.selected].reverse() })).toBe(true);
    expect(correct(q, { ...answer, selected: [q.choices[1], q.choices[1]] })).toBe(false);
    expect(correct(q, { ...answer, selected: [q.choices[0], q.choices[1]] })).toBe(false);
    for (const lang of ['km', 'en'])
      for (const line of voiceLines(lang)) {
        expect(q.choices).not.toContain(line.text);
      }
  });
});
