import { act, fireEvent } from '@testing-library/react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { describeSkillContract, describeActivitySmoke, renderActivity } from '../kit/testing';
import { PICTURES } from '../kit/early/Picture';
import { createMixer } from '../kit/early/mixer';
import { PracticeProgressAPI } from '../../lib/practiceProgress';
import course from '../../curriculum/course.json';
import { skill } from '.';
import { examples } from './scenarios';
import { prepare, questions, type Params } from './questions';
import script from './lines.json';
import { describeSkillLocales } from '../kit/testing/skillLocales';
import { PreferencesAPI } from '../../lib/preferences';
import { skillLines } from '../kit/i18n';
import audio from './audio/manifest.json';
import { clipUrl, clipUrlsFor } from '../../lib/voiceClips';

describeSkillContract(skill);
describeActivitySmoke(skill);

const later = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const tiles = () => Array.from(document.querySelectorAll<HTMLButtonElement>('.cc-choice'));
const tap = (text: string) => {
  const choice = tiles().find((e) => e.getAttribute('aria-label') === text);
  expect(choice, text).toBeDefined();
  fireEvent.click(choice!);
};

describe('Kindergarten Social Studies', () => {
  it("registers every recorded line for Koda's offline downloader, and records nothing it no longer says", () => {
    const urls = new Set(clipUrlsFor(skill.manifest.id));
    const lines = new Set(script);
    for (const line of Object.keys(audio)) {
      expect(lines.has(line), line).toBe(true);
      expect(urls.has(clipUrl(line)!), line).toBe(true);
    }
  });

  it('never shows the answer in the question picture, and has fresh questions for a second round', () => {
    for (const [mode, scenes] of Object.entries(examples)) {
      expect(scenes.length, mode).toBeGreaterThanOrEqual(5);
      for (const scene of scenes) {
        const right = scene.choices[scene.path[scene.path.length - 1]].pictures.join();
        if (scene.model.pictures.length) expect(right, scene.prompt).not.toBe(scene.model.pictures.join());
      }
    }
  });

  it('walks a road that joins up, one square at a time', () => {
    for (const { path, choices } of examples.route) {
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]];
        expect(Math.abs((a % 3) - (b % 3)) + Math.abs(Math.floor(a / 3) - Math.floor(b / 3))).toBe(1);
      }
      expect(path.slice(1, -1).every((i) => choices[i].road)).toBe(true);
    }
  });

  it('includes every topic once and mixes five distinct skills per practice', () => {
    const refs = course.units.flatMap((u) => u.lessons).filter((s) => s.startsWith('kindergarten-community/'));
    expect(refs).toEqual(skill.lessons.map((l) => 'kindergarten-community/' + l.id));
    expect(refs).toHaveLength(55);
    const unit: string[] = [];
    const topics: string[] = [];
    for (const lesson of skill.lessons) {
      const params = lesson.params as Params;
      const round = questions(params);
      if (!round.practice) {
        const mode = params.question!.mode!;
        unit.push(mode);
        topics.push(mode);
        expect(round.total).toBe(3);
        const demo = round.demonstration();
        const qs = [1, 2, 3].map((i) => round.build(i));
        expect(new Set([demo, ...qs].map((q) => q.model)).size).toBe(4);
        continue;
      }
      expect(params.question!.modes).toEqual(unit);
      const qs = [1, 2, 3, 4, 5].map((i) => round.build(i));
      expect(new Set(qs.map((q) => q.taskKind)).size).toBe(5);
      expect(qs.every((q) => q.path.length === 1)).toBe(true);
      unit.length = 0;
    }
    expect(topics).toEqual(Object.keys(examples));
    expect(topics).toHaveLength(47);
  });

  it('keeps every illustrated choice, spoken cue and answer aligned after shuffling', () => {
    let seed = 42;
    const mixer = createMixer(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const lines = new Set(script);
    for (const [mode, scenes] of Object.entries(examples)) {
      const locations = new Set<number>();
      for (const scene of scenes) {
        for (const item of [scene.model, ...scene.choices, ...(scene.key ?? [])]) {
          if (item.label && !item.road) expect(lines.has(item.label), item.label).toBe(true);
          for (const p of item.pictures)
            expect(PICTURES.has(p) || ['kit-globe', 'kit-calendar', 'kit-camera'].includes(p), p).toBe(true);
        }
        for (let i = 1; i <= 16; i++) {
          const q = prepare(mode, scene, i, i % 2 === 0, mixer);
          expect(lines.has(q.prompt), q.prompt).toBe(true);
          const right = q.choices[q.path[0]];
          expect(new Set(q.choices.map((c) => c.label)).size, mode).toBe(q.choices.length);
          expect(q.path.map((n) => q.choices[n].label).join(' → ')).toBe(q.expected);
          locations.add(q.path[0]);
          if (q.legend) {
            const destination = q.legend.find((pair) => pair.symbol === right)!.place;
            expect(q.prompt.toLowerCase()).toContain(destination.label.toLowerCase());
          } else if (!q.practice) expect(q.path.map((n) => q.choices[n])).toEqual(scene.path.map((n) => scene.choices[n]));
          if (mode === 'compass') expect(q.prompt).toContain(['north', 'west', 'east', 'south'][q.path[0]]);
          if (mode === 'check' || mode === 'vote')
            expect(q.model.pictures.filter((p) => p === right.pictures[0])).toHaveLength(mode === 'check' ? 2 : 3);
          if (mode === 'enough') {
            const friends = q.model.pictures.filter((p) => p === q.model.pictures[0]).length;
            expect(right.pictures[0]).toBe('number-' + (2 * friends - q.model.pictures.length));
          }
        }
      }
      expect(locations.size, mode).toBeGreaterThan(1);
    }
  });

  it('plays each teaching round and each practice to the finish through the host', async () => {
    vi.useFakeTimers();
    try {
      for (const lesson of skill.lessons) {
        const params = lesson.params as Params;
        const level = 9000 + (lesson.params as { level: number }).level;
        const h = renderActivity(skill.activities[lesson.activity.split('/')[1]], {
          params: lesson.params,
          level,
          features: { koda_first: false },
          settings: { praiseMs: 0 },
        });
        try {
          for (let i = 0; i < params.question!.questionsPerRound!; i++) {
            const given = h.koda.only('learning.present')[i].args[0] as { expected: string };
            expect(tiles().length, lesson.title).toBeGreaterThan(1);
            for (const s of given.expected.split(' → ')) tap(s);
            expect(document.querySelector('.cc-board')?.getAttribute('data-result'), lesson.id).toBe('done');
            await later(800);
          }
          expect(
            h.results.map((r) => r.accuracy),
            lesson.title,
          ).toEqual([1]);
        } finally {
          h.unmount();
          PracticeProgressAPI.clear(level);
        }
      }
    } finally {
      vi.useRealTimers();
    }
  }, 90000);

  it('skips and replays a separate demonstration and helps after a miss', async () => {
    vi.useFakeTimers();
    const h = renderActivity(skill.activities.map, {
      params: { mode: 'key', questionsPerRound: 1 },
      settings: { praiseMs: 0 },
    });
    try {
      const skip = () =>
        fireEvent.click(
          document.querySelector<HTMLButtonElement>('.cc-board')!.closest('.relative')!.querySelector('button.absolute')!,
        );
      await later(800);
      expect(document.querySelector('[data-testid=early-hand]')).toBeTruthy();
      skip();
      const expected = (h.koda.only('learning.present')[0].args[0] as { expected: string }).expected;
      fireEvent.click(document.querySelector('.cc-replay')!);
      skip();
      expect(h.koda.count('learning.answered')).toBe(0);
      fireEvent.click(tiles().find((t) => t.getAttribute('aria-label') !== expected)!);
      await later(710);
      expect(document.querySelector('[data-state="hint"] button')?.getAttribute('aria-label')).toBe(expected);
      tap(expected);
      await later(800);
      expect(h.results[0].accuracy).toBe(0);
      expect(h.koda.count('learning.supportUsed')).toBeGreaterThan(0);
    } finally {
      h.unmount();
      vi.useRealTimers();
    }
  });

  it('resumes an interrupted practice at the next question', async () => {
    vi.useFakeTimers();
    const level = 90100;
    const start = () =>
      renderActivity(skill.activities.explore, { params: skill.lessons[6].params, level, settings: { praiseMs: 0 } });
    let h = start();
    try {
      expect(document.querySelector('.cc-replay')).toBeNull();
      tap((h.koda.only('learning.present')[0].args[0] as { expected: string }).expected);
      await later(800);
      h.unmount();
      h = start();
      expect(h.koda.only('learning.present')[0].args[0]).toMatchObject({ index: 2 });
    } finally {
      h.unmount();
      PracticeProgressAPI.clear(level);
      vi.useRealTimers();
    }
  });
});

describeSkillLocales('kindergarten-community', { complete: ['km'] });

describe('in Khmer', () => {
  beforeEach(() => PreferencesAPI.update({ language: 'km' }));
  afterEach(() => PreferencesAPI.update({ language: null }));

  it('has every line in Khmer, and no two answers with the same name', () => {
    const line = skillLines('kindergarten-community');
    const said = skill.voiceLines!('km');
    expect(said.map((l) => l.base)).toEqual(script);
    for (const { text, base } of said) expect(text, base).not.toMatch(/[A-Za-z]/);
    for (const scene of Object.values(examples).flat())
      expect(new Set(scene.choices.map((c) => line(c.label))).size, scene.prompt).toBe(scene.choices.length);
  });

  it('shows nothing in English, and keeps the answer in the log in English', () => {
    for (const lesson of skill.lessons) {
      const h = renderActivity(skill.activities[lesson.activity.split('/')[1]], { params: lesson.params, features: { koda_first: false } });
      const board = document.querySelector('.cc-board')!;
      expect(board.textContent, lesson.id).not.toMatch(/[A-Za-z]/);
      for (const e of board.querySelectorAll('button[aria-label]')) expect(e.getAttribute('aria-label'), lesson.id).not.toMatch(/[A-Za-z]/);
      expect((h.koda.only('learning.present')[0].args[0] as { expected: string }).expected).toMatch(/^[A-Z0-9]/);
      h.unmount();
      PracticeProgressAPI.clear(1);
    }
  });
});
