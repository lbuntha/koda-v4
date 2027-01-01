import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import {
  describeSkillContract,
  describeActivitySmoke,
  describeSkillLocales,
} from '../kit/testing';
import {
  solutionOf,
  startOf,
  judge,
  ready,
  givenAs,
} from '../kit/board/answers';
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
        expect(ask.questionFor(params, step - 1, 0, true).mode).toBe(
          ask.questionFor(params, step).mode,
        );
        refs.add(reply.ref);
        if (p.practice)
          expect(reply.ref).toMatch(
            step === 8 ? /practice\.[12]$/ : /\.(9|10)$/,
          );
        if (bank[p.mode].some((c) => c.anchor))
          expect(Boolean(reply.anchor)).toBe(step === p.questionsPerRound);
      }
      expect(refs.size, p.mode).toBe(p.questionsPerRound);
    }
  });
  it('asks for real reading: three choices, no answer given away by its place, length or pattern', () => {
    // These words come in pairs: add or keep the ending, one spelling or the other.
    // The same sentence with another name in it is still the same choice.
    const plain = (text: string) =>
      text.replace(/^(\w+) (?=was|is|had|went)/, '');
    const pairs = ['e01-02', 'e01-05', 'e03-04'];
    for (const [id, cards] of Object.entries(bank)) {
      const picks = cards.filter(
        (c) => c.mode === 'pick' && !pairs.includes(id),
      );
      for (const c of picks)
        expect(
          new Set(c.options).size,
          id + ' ' + c.page,
        ).toBeGreaterThanOrEqual(3);
      const longest = picks.filter((c) =>
        c.options.every(
          (o) => o === c.answer[0] || o.length + 2 < c.answer[0].length,
        ),
      );
      if (picks.length > 4)
        expect(
          longest.length / picks.length,
          id + ' longest',
        ).toBeLessThanOrEqual(0.6);
      // A wrong choice that keeps coming back must be the right one somewhere else in the lesson.
      const wrong = picks.flatMap((c) =>
        c.options.filter((o) => !c.answer.includes(o)),
      );
      const right = new Set(picks.map((c) => c.answer[0]));
      for (const o of new Set(wrong))
        if (!right.has(o))
          expect(
            wrong.filter((x) => plain(x) === plain(o)).length,
            id + ' repeats ' + o,
          ).toBeLessThanOrEqual(4);
    }
  });
  it('gives each story unit its own stories', () => {
    const pages = (unit: string) =>
      Object.entries(bank)
        .filter(([id]) => id.startsWith(unit) && !id.endsWith('practice'))
        .flatMap(([, cards]) => cards.map((c) => c.page));
    for (const name of [
      'Mina',
      'Dara',
      'Jo',
      'Lina',
      'Arun',
      'Kim',
      'Sori',
      'Maya',
      'Ben',
      'Mali',
    ]) {
      const again = (unit: string) =>
        pages(unit).filter((p) => new RegExp('\\b' + name + '\\b').test(p))
          .length;
      expect(again('e06'), name).toBe(0);
      if (name !== 'Dara') expect(again('e14'), name).toBe(0); // Dara's flute is the long story
    }
    const facts = new Set(pages('e08').flatMap((p) => p.split(/\n|(?<=\.) /)));
    for (const p of pages('e15'))
      for (const line of p.split(/\n|(?<=\.) /))
        expect(facts.has(line), line).toBe(false);
  });
  it('gives every mixed practice a hint of its own', () => {
    const hints = lessons.lessons
      .filter((l) => l.id.endsWith('practice'))
      .map((l) => l.params.play.kidTip);
    expect(new Set(hints).size).toBe(16);
  });
  it('says when there is more to read, and stops saying it at the end', () => {
    const size = (name: string, value: number) =>
      vi
        .spyOn(HTMLElement.prototype, name as 'clientHeight', 'get')
        .mockReturnValue(value);
    const spies = [size('scrollHeight', 900), size('clientHeight', 300)];
    const reply = {
      ...bank['e07-03'][6],
      type: 'reading' as const,
      ref: 'long',
    };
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
      const button = () => view.container.querySelector('[data-early="more"]');
      expect(button()).not.toBeNull();
      const box = view.container.querySelector('.reader-text')!;
      box.scrollTop = 600;
      fireEvent.scroll(box);
      expect(button()).toBeNull();
    } finally {
      view.unmount();
      spies.forEach((s) => s.mockRestore());
    }
  });
  it('requires a plan before composition and limits the review to three sentences', () => {
    const reply = {
      ...bank['e14-02'][1],
      type: 'reading' as const,
      ref: 'story',
    };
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
        fireEvent.click(
          view.container.querySelector('[data-early="' + name + '"]')!,
        );
      click('plan-0');
      expect(view.container.querySelector('textarea')).toBeNull();
      click('plan-1');
      const box = view.container.querySelector('textarea')!;
      const review = view.container.querySelector<HTMLButtonElement>(
        '[data-early="share"]',
      )!;
      fireEvent.change(box, {
        target: { value: 'I ran. I fell. I got up. I walked.' },
      });
      expect(review.disabled).toBe(true);
      fireEvent.change(box, { target: { value: 'I got up and walked.' } });
      expect(review.disabled).toBe(false);
    } finally {
      view.unmount();
    }
  });
});
