import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { describeSkillContract, describeActivitySmoke, renderActivity } from '../kit/testing';
import { PICTURES } from '../kit/early/Picture';
import { createMixer } from '../kit/early/mixer';
import course from '../../curriculum/course.json';
import { skill } from '.';
import lines from './lines.json';
import { describeSkillLocales } from '../kit/testing/skillLocales';
import { PreferencesAPI } from '../../lib/preferences';
import { line, observation, promptFor, spokenFor, voiceLines } from './questions';
import { bank, deck, label, labs, lines as spoken, pictures, type Params } from './questions';

describeSkillContract(skill);
describeActivitySmoke(skill);

describe('Kindergarten Science', () => {
  it('keeps the course in teaching order with one five-question practice per unit', () => {
    const refs = course.units.flatMap((u) => u.lessons).filter((id) => id.startsWith('kindergarten-science/'));
    expect(refs).toEqual(skill.lessons.map((l) => 'kindergarten-science/' + l.id));
    expect(Object.keys(bank)).toHaveLength(47);
    expect(refs).toHaveLength(55);
    const unit: string[] = [];
    for (const lesson of skill.lessons) {
      const params = lesson.params as Params;
      const round = deck(params);
      if (!round.practice) {
        expect(round.total).toBe(3);
        unit.push(params.question!.mode!);
        continue;
      }
      expect(params.question!.modes).toEqual(unit);
      expect(round.total).toBe(5);
      const mix = [1, 2, 3, 4, 5].map((i) => round.build(i));
      expect(new Set(mix.map((q) => q.mode)).size).toBe(5);
      expect(mix.every((q) => !q.trial)).toBe(true);
      unit.length = 0;
    }
    expect(unit).toHaveLength(0);
  });
  it('keeps replay examples fresh, predictions separate and positions independent', () => {
    let seed = 347;
    const mixer = createMixer(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    for (const mode of Object.keys(bank)) {
      expect(bank[mode].length, mode).toBeGreaterThanOrEqual(7);
      const positions = new Set<number>();
      const played = new Set<string[]>();
      for (let n = 0; n < 10; n++) {
        const round = deck({ mode }, mixer);
        const seen = new Set([round.demonstration().others]);
        for (const i of [1, 2, 3]) {
          const q = round.build(i);
          expect(q).toBe(round.build(i));
          expect(!!q.trial).toBe(labs.includes(mode));
          for (const scene of q.trial ? [q.trial, q] : [q]) {
            expect(seen.has(scene.others), mode).toBe(false);
            seen.add(scene.others);
            expect(new Set(scene.choices.map(label)).size).toBe(scene.choices.length);
            expect(scene.choices.filter((c) => c === scene.answer)).toHaveLength(1);
          }
          played.add(q.others);
          positions.add(q.choices.indexOf(q.answer));
          expect(q.expected).toBe(label(q.answer));
        }
      }
      expect(positions.size, mode).toBeGreaterThan(1);
      expect(played.size, mode).toBeGreaterThanOrEqual(5);
    }
  });
  it('lists the English speech and uses available pictures', () => {
    expect(lines).toEqual(spoken());
    for (const scene of Object.values(bank).flat()) {
      for (const p of [scene.subject, scene.answer, ...scene.others].flatMap(pictures)) {
        if (!p.startsWith('@') && !p.startsWith('kit-')) expect(PICTURES.has(p), p).toBe(true);
      }
    }
  });
  it('compares the facing poles and daylight lengths drawn in the diagrams', () => {
    for (const q of bank.poles) {
      const ends = pictures(q.subject)[0].slice(6);
      expect(q.answer.startsWith('@apart')).toBe(ends[1] === ends[3]);
    }
    for (const q of bank.daylight) {
      const spaces = (c: string) => Number(pictures(c)[0].slice(4));
      expect(spaces(q.answer) > spaces(q.others[0])).toBe(q.prompt.includes('more'));
    }
  });
});

describeSkillLocales('kindergarten-science', { complete: ['km'] });

describe('in Khmer', () => {
  beforeEach(() => PreferencesAPI.update({ language: 'km' }));
  afterEach(() => PreferencesAPI.update({ language: null }));

  it('shows, says and lists every question, card and result in Khmer', () => {
    const listed = new Set(voiceLines('km').map((l) => l.text));
    for (const text of listed) expect(text).not.toMatch(/[A-Za-z]/);
    for (const [mode, scenes] of Object.entries(bank)) {
      for (const item of scenes) {
        const scene = { ...item, mode, choices: [item.answer, ...item.others] };
        expect(promptFor(scene)).not.toMatch(/[A-Za-z]/);
        for (const part of spokenFor(scene)) expect(listed.has(part), part).toBe(true);
        for (const card of scene.choices) {
          expect(listed.has(line(label(card))), card).toBe(true);
          if (labs.includes(mode)) expect(listed.has(line(observation(scene, card))), card).toBe(true);
        }
        // Two different answers must not share a Khmer name.
        expect(new Set(scene.choices.map((c) => line(label(c)))).size, item.prompt).toBe(scene.choices.length);
      }
    }
  });

  it('opens every lesson with nothing left in English', () => {
    for (const lesson of skill.lessons) {
      const h = renderActivity(skill.activities[lesson.activity.split('/')[1]], { params: lesson.params, features: { koda_first: false } });
      const board = document.body.querySelector('.ks-board')!;
      const shown = [board.textContent ?? '', ...[...board.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label')!)];
      for (const text of shown) expect(text, lesson.id).not.toMatch(/[A-Za-z]{2,}/);
      h.unmount();
    }
  });
});
