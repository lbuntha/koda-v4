import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeSkillContract, describeActivitySmoke, renderActivity } from '../kit/testing';
import { createMixer } from '../kit/early/mixer';
import { PICTURES } from '../kit/early/Picture';
import * as clips from '../../lib/voiceClips';
import { skill } from '.';
import { words, stories, deck, make, ui, voiceLines, type Mode } from './questions';
describeSkillContract(skill);
describeActivitySmoke(skill);

const modes: Mode[] = ['build', 'repair', 'read'];
describe('Grade 1 English Builders', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  it('keeps distinct targets, solvable banks and one actual error on every repair', () => {
    expect(stories.length).toBe(words.length);
    const speech = new Set(voiceLines().map((line) => line.text));
    for (const mode of modes)
      for (let row = 1; row < words.length; row++)
        for (const fix of [false, true]) {
          const q = make(mode, row, fix, createMixer());
          expect(q.target.every((x) => q.bank.includes(x))).toBe(true);
          expect(new Set(q.bank).size).toBe(q.bank.length);
          expect(speech.has(q.spoken) && speech.has(q.praise)).toBe(true);
          if (q.passage) {
            expect(q.passage).toContain(q.praise);
            expect(q.spoken).not.toContain(q.expected);
          } else expect(PICTURES.has(q.expected)).toBe(true);
          if (fix || mode === 'repair') expect(q.initial.filter((x, i) => x !== q.target[i])).toHaveLength(1);
          else expect(q.initial).toHaveLength(0);
        }
  });
  it('keeps a stable question on retry and rotates the next three on replay', () => {
    for (const mode of modes) {
      const draw = deck(
        { mode },
        createMixer(() => 0),
      );
      const first = draw(1);
      expect(draw(1)).toBe(first);
      const cards = [first, draw(2), draw(3), draw(1), draw(2), draw(3)];
      expect(cards.map((q) => q.fix)).toEqual([false, false, true, false, false, true]);
      expect(new Set(cards.map((q) => q.expected)).size).toBe(6);
    }
    const practice = deck({ practice: true, modes });
    const cards = [1, 2, 3, 4, 5].map((i) => practice(i));
    expect(new Set(cards.map((q) => q.mode)).size).toBe(3);
    expect(cards.every((q) => !q.fix)).toBe(true);
  });
  it('keeps the draft after a miss, waits for encouragement and celebrates a retry', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const played = vi.spyOn(clips, 'playReaction').mockImplementation((_group, _rate, _id, end) => {
      window.setTimeout(() => end?.(), 1000);
      return true;
    });
    const h = renderActivity(skill.activities.tiles, {
      skillId: 'grade1-english',
      features: { koda_first: false },
      params: { question: { mode: 'build' } },
    });
    const later = (ms: number) =>
      act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
      });
    const speech = () => h.koda.only('speech.say').map((c) => c.args[0]);
    const tap = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
    await later(50);
    const answer = words.find((row) => h.text().includes(row[2]))![0];
    for (const c of answer[0] + 'a' + answer[0])
      fireEvent.click(document.querySelector('[data-early="key-' + c + '"]')!);
    tap(ui.check);
    expect(played.mock.calls.at(-1)?.[0]).toBe('incorrect');
    await later(900);
    expect(speech()).not.toContain(ui.end);
    await later(200);
    expect(speech()).toContain(ui.end);
    fireEvent.click(document.querySelector('[data-early="slot-2"]')!);
    fireEvent.click(document.querySelector('[data-early="key-' + answer[2] + '"]')!);
    tap(ui.check);
    expect(played.mock.calls.at(-1)?.[0]).toBe('correct');
    await later(1050);
    expect(speech()).toContain(ui.keep);
  });
});
