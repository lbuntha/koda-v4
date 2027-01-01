import { describe, it, expect } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { describeSkillContract, describeActivitySmoke, describeSkillLocales } from '../kit/testing';
import { solutionOf, startOf, judge, ready, givenAs } from '../kit/board/answers';
import { Reading } from '../kit/board/replies/reading';
import { skill } from '.';
import { ask, bank } from './internal/ask';
import { tx } from './activities/Board';
import lessons from './lessons.json';

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales('grade3-english');

describe('English Builders, Grade 3', () => {
  it('accepts the key for every case and keeps typed answers out of events', () => {
    expect(lessons.lessons).toHaveLength(96);
    for (const [id, cards] of Object.entries(bank)) {
      expect(cards).toHaveLength(id.endsWith('practice') ? 2 : 10);
      for (const card of cards) {
        const q = { ...card, type: 'reading' as const, ref: id };
        const made = solutionOf(q);
        expect(judge(q, made).is, id).toBe('right');
        expect(ready(q, startOf(q))).toBe(false);
        if (q.mode === 'type') expect(givenAs(q, made)).toBe('typed');
        if (q.write) expect(new Set(q.plan).size).toBeGreaterThanOrEqual(2);
        if (q.anchor) {
          const words = q.page.trim().split(/\s+/).length;
          expect(words).toBeGreaterThanOrEqual(80);
          expect(words).toBeLessThanOrEqual(200);
        }
      }
    }
  });
  it('keeps practice fresh on the board and on zero-based worksheets', () => {
    for (const {
      params: { question: p },
    } of lessons.lessons) {
      const params = { ...p, path: undefined, seed: 'class' };
      const refs = new Set<string>();
      for (let step = 1; step <= p.questionsPerRound; step++) {
        const { reply, ask: prompt } = ask.questionFor(params, step);
        if (reply.type !== 'reading') throw Error(p.mode);
        expect(tx(prompt.key)).not.toContain('skills.grade3-english.');
        expect(ask.questionFor(params, step - 1, 0, true).mode).toBe(ask.questionFor(params, step).mode);
        refs.add(reply.ref);
        if (p.practice) expect(reply.ref).toMatch(step === 8 ? /practice\.[12]$/ : /\.(9|10)$/);
        if (bank[p.mode].some((c) => c.anchor))
          expect(Boolean(reply.anchor)).toBe(step === p.questionsPerRound);
      }
      expect(refs.size, p.mode).toBe(p.questionsPerRound);
    }
  });
  it('requires a plan before composition and limits the review to three sentences', () => {
    const reply = { ...bank['e14-02'][1], type: 'reading' as const, ref: 'story' };
    const view = render(
      <Reading
        reply={reply}
        made={startOf(reply)}
        live
        shaking={null}
        solved={false}
        move={() => {}}
        choose={() => {}}
      />,
    );
    try {
      const click = (name: string) =>
        fireEvent.click(view.container.querySelector('[data-early="' + name + '"]')!);
      click('plan-0');
      expect(view.container.querySelector('textarea')).toBeNull();
      click('plan-1');
      const box = view.container.querySelector('textarea')!;
      const review = view.container.querySelector<HTMLButtonElement>('[data-early="share"]')!;
      fireEvent.change(box, { target: { value: 'I ran. I fell. I got up. I walked.' } });
      expect(review.disabled).toBe(true);
      fireEvent.change(box, { target: { value: 'I got up and walked.' } });
      expect(review.disabled).toBe(false);
    } finally {
      view.unmount();
    }
  });
});
