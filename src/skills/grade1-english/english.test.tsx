import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { describeSkillContract, describeActivitySmoke, renderActivity } from '../kit/testing';
import { createMixer } from '../kit/early/mixer';
import { PICTURES } from '../kit/early/Picture';
import * as clips from '../../lib/voiceClips';
import { skill } from '.';
import { MODES, STORIES, deck, hint, make, pictureOf, rowsOf, say, ui, voiceLines } from './questions';
describeSkillContract(skill);
describeActivitySmoke(skill);

describe('Grade 1 English Builders', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });
  it('has a picture and a recording for everything, and every mistake can be put right', () => {
    const speech = new Set(voiceLines().map((line) => line.text));
    for (const mode of MODES)
      for (let row = 0; row < rowsOf(mode); row++)
        for (const fix of row ? [false, true] : [false]) {
          const q = make(mode, row, fix, createMixer(), 1);
          expect(q.target.every((x) => q.bank.includes(x))).toBe(true);
          expect(new Set(q.bank).size).toBe(q.bank.length);
          expect(new Set(q.target).size).toBe(q.target.length);
          for (const line of [...q.spoken, q.praise, q.how]) expect(speech).toContain(line);
          const shown = mode === 'read' ? q.bank.map(pictureOf) : [q.picture!, ...(q.from ? [q.from.picture] : [])];
          for (const picture of shown) expect(PICTURES, picture).toContain(picture);
          if (q.initial.length) {
            expect(q.target.filter((x, i) => x !== q.initial[i])).toHaveLength(1);
            expect(speech).toContain(hint(q, q.initial));
          }
          if (fix) expect(q.initial.length).toBeGreaterThan(0);
        }
  });
  it('gives nothing away: help and hints never say the word, and a story says its three things in order', () => {
    for (const mode of MODES)
      for (let row = 1; row < rowsOf(mode); row++) {
        const q = make(mode, row, true, createMixer());
        const words = mode === 'read' ? q.target : [q.expected];
        for (const line of [q.how, hint(q, q.initial)]) for (const word of words) expect(line.toLowerCase().split(/[^a-z]+/)).not.toContain(word);
      }
    for (const { lines, show, slip, other } of STORIES) {
      const read = lines.join(' ').toLowerCase().split(/[^a-z]+/);
      const at = show.split(' ').map((word) => read.indexOf(word));
      expect(at.every((x, i) => x > (at[i - 1] ?? -1))).toBe(true);
      expect(read).not.toContain(slip[1]);
      expect(read).not.toContain(other);
    }
  });
  it('keeps a stable question on retry and rotates the next three on replay', () => {
    for (const mode of MODES) {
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
    const practice = deck({ practice: true });
    const cards = [1, 2, 3, 4, 5].map((i) => practice(i));
    expect(new Set(cards.map((q) => q.mode)).size).toBe(5);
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
    const answer = document.querySelector<HTMLElement>('.ge-word [data-picture]')!.dataset.picture!;
    for (const c of answer[0] + 'a' + answer[0])
      fireEvent.click(document.querySelector('[data-early="key-' + c + '"]')!);
    tap(ui.check);
    expect(played.mock.calls.at(-1)?.[0]).toBe('incorrect');
    await later(900);
    expect(speech()).not.toContain(say.end);
    await later(200);
    expect(speech()).toContain(say.end);
    fireEvent.click(document.querySelector('[data-early="slot-2"]')!);
    fireEvent.click(document.querySelector('[data-early="key-' + answer[2] + '"]')!);
    tap(ui.check);
    expect(played.mock.calls.at(-1)?.[0]).toBe('correct');
    await later(1050);
    expect(speech()).toContain(say.keep);
  });
});
