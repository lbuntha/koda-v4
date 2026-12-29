import { beforeEach, describe, expect, it } from 'vitest';
import { skill as counting } from '../skills/counting';
import { countingVoiceLines } from '../skills/counting/internal/voiceLines';
import {
  countLines,
  gradeOfAge,
  lineGrades,
  studioLines,
  type SavedLine,
  type VoiceSource,
} from './lines';
import { forgetHeardLines, heardLines, noteHeardLine } from '../lib/heardLines';
import { translate } from '../lib/i18n';
import { commonVoiceLanguages, commonVoiceLines } from '../voice/common/lines';

const INTRO_KM = 'រាប់ជាជួរ! ប៉ះរបស់នីមួយៗតាមលំដាប់ ដើម្បីរកចំនួនសរុប។';
const INTRO_EN = 'Count in a row! Touch each item in order to find the total.';

const saved = (text: string, extra: Partial<SavedLine> = {}): SavedLine => ({
  text,
  base: '',
  clipId: 'a'.repeat(64),
  status: 'draft',
  ...extra,
});

describe('studioLines', () => {
  it("lists Counting's Khmer lesson intros beside their English", () => {
    const intro = studioLines(counting, 'km', [], []).find(
      (l) => l.text === INTRO_KM,
    );
    expect(intro).toMatchObject({
      base: INTRO_EN,
      source: 'intro',
      status: 'missing',
      changed: false,
      label: 'រាប់ជួរ',
    });
  });

  it("adds the skill's own lines, with the same words the activity says", () => {
    const lines = studioLines(counting, 'km', [], []);
    expect(lines.find((l) => l.text === 'បី')).toMatchObject({
      base: 'three',
      source: 'skill',
    });
    expect(lines.find((l) => l.group === 'correct')).toMatchObject({
      text: 'រាប់បានល្អណាស់!',
      source: 'skill',
    });
    expect(
      lines.some((l) => l.source === 'skill' && /រ៉ុក្កែត/.test(l.text)),
    ).toBe(true);
  });

  it("joins the server's rows by the sentence, ignoring spacing, and flags English that moved on", () => {
    const lines = studioLines(
      counting,
      'km',
      [],
      [
        saved(`  ${INTRO_KM.replace(' ', '  ')} `, {
          status: 'approved',
          base: 'An older English line.',
        }),
      ],
    );
    const intro = lines.find((l) => l.text === INTRO_KM)!;
    expect(intro.status).toBe('approved');
    expect(intro.changed).toBe(true);
  });

  it('offers lines heard while playing, and keeps a saved line nobody says any more', () => {
    const lines = studioLines(
      counting,
      'km',
      ['ប៉ះកាដូម្ដងមួយៗ។ រាប់ពេលប៉ះ!', 'ប្រយោគថ្មី'],
      [saved('ប្រយោគចាស់')],
    );
    expect(lines.find((l) => l.text === 'ប្រយោគថ្មី')).toMatchObject({
      source: 'heard',
      base: '',
      status: 'missing',
    });
    expect(lines.find((l) => l.text === 'ប្រយោគចាស់')).toMatchObject({
      source: 'saved',
      status: 'draft',
    });
    // Heard, but the skill already lists it: shown once, as the skill's line.
    expect(
      lines
        .filter((l) => l.text === 'ប៉ះកាដូម្ដងមួយៗ។ រាប់ពេលប៉ះ!')
        .map((l) => l.source),
    ).toEqual(['skill']);
  });

  it('lists nothing twice, and counts each status', () => {
    const lines = studioLines(
      counting,
      'km',
      [],
      [saved('បី', { status: 'approved' }), saved('ពីរ')],
    );
    expect(new Set(lines.map((l) => l.text)).size).toBe(lines.length);
    const counts = countLines(lines);
    expect(counts.approved).toBe(1);
    expect(counts.draft).toBe(1);
    expect(counts.missing).toBe(counts.all - 2);
  });

  it('skips intros that are not translated yet — the English already ships recorded', () => {
    const lines = studioLines(counting, 'xx', [], []);
    expect(lines.filter((l) => l.source === 'intro')).toEqual([]);
  });
});

describe('countingVoiceLines', () => {
  it('pairs every Khmer line with English and leaves no placeholder unfilled', () => {
    for (const line of countingVoiceLines('km')) {
      expect(line.text).not.toMatch(/[{}]/);
      expect(line.base).not.toMatch(/[{}]/);
      expect(line.base).toBeTruthy();
    }
  });
});

describe('heard lines', () => {
  beforeEach(() => localStorage.clear());

  it('notes each sentence once, per skill and language, and forgets on request', () => {
    noteHeardLine('counting', 'km', 'ប៉ះ  កាដូ');
    noteHeardLine('counting', 'km', 'ប៉ះ កាដូ');
    noteHeardLine('counting', 'km', 'មួយ');
    noteHeardLine('addition', 'km', 'បូក');
    expect(heardLines('counting', 'km')).toEqual(['ប៉ះ កាដូ', 'មួយ']);
    forgetHeardLines('counting', 'km', 'មួយ');
    expect(heardLines('counting', 'km')).toEqual(['ប៉ះ កាដូ']);
    forgetHeardLines('counting', 'km');
    expect(heardLines('counting', 'km')).toEqual([]);
    expect(heardLines('addition', 'km')).toEqual(['បូក']);
  });

  it('keeps only the most recent few hundred', () => {
    for (let i = 0; i < 320; i += 1)
      noteHeardLine('counting', 'km', `line ${i}`);
    const lines = heardLines('counting', 'km');
    expect(lines).toHaveLength(300);
    expect(lines[0]).toBe('line 20');
  });
});

describe('commonVoiceLines', () => {
  it("pairs Khmer praise, 'not quite' and number words line for line with the English", () => {
    const lines = commonVoiceLines('km');
    const correct = lines.filter((l) => l.group === 'correct');
    const incorrect = lines.filter((l) => l.group === 'incorrect');
    expect(correct).toHaveLength(7);
    expect(incorrect).toHaveLength(5);
    expect(correct.at(-1)).toEqual({
      text: 'ពូកែណាស់!',
      base: 'Great job!',
      group: 'correct',
    });
    expect(lines.find((l) => l.base === 'twenty')?.text).toBe('ម្ភៃ');
    for (const line of lines) expect(line.base, line.text).toBeTruthy();
  });

  it('starts with the way words and the news, in English too, exactly as the screen says them', () => {
    const km = commonVoiceLines('km').slice(0, 10);
    const en = commonVoiceLines('en');
    expect(en.map((l) => l.text)).toEqual(km.map((l) => l.base));
    expect(km.find((l) => l.base === 'Left')?.text).toBe(
      translate('world.way.left', undefined, 'km'),
    );
    expect(new Set(en.map((l) => l.text)).size).toBe(10);
  });

  it('is a file per language: Khmer today, nothing for a language without one', () => {
    expect(commonVoiceLanguages()).toContain('km');
    expect(commonVoiceLines('vi')).toEqual([]);
  });

  it("lists as Studio's Common entry like any skill", () => {
    const lines = studioLines(
      { manifest: { id: 'common' }, lessons: [], voiceLines: commonVoiceLines },
      'km',
      [],
      [],
    );
    expect(lines).toHaveLength(commonVoiceLines('km').length);
    expect(new Set(lines.map((l) => l.source))).toEqual(new Set(['skill']));
  });
});

describe('grades', () => {
  const lesson = (id: string, age: number, prompt: string) =>
    ({
      id,
      title: id,
      ageBand: [age, age + 1],
      params: { play: { audioPrompt: prompt } },
    }) as unknown as VoiceSource['lessons'][number];
  const skill: VoiceSource = {
    manifest: { id: 'x' },
    lessons: [
      lesson('a', 6, 'Count the dots.'),
      lesson('b', 10, 'Divide the cake.'),
      lesson('c', 9, 'Count the dots.'),
    ],
  };

  it('turns an age into a grade: four is Pre-K, five Kindergarten, six Grade 1, kept to Grade 12', () => {
    expect([
      gradeOfAge(4),
      gradeOfAge(5),
      gradeOfAge(6),
      gradeOfAge(9),
      gradeOfAge(10),
      gradeOfAge(20),
    ]).toEqual([-1, 0, 1, 4, 5, 12]);
  });

  it("gives a line the youngest lesson it is in, and anything else the skill's youngest", () => {
    const grades = lineGrades(skill);
    expect(grades.of('Count the dots.')).toBe(1);
    expect(grades.of('Divide  the cake. ')).toBe(5);
    expect(grades.of('Great job!')).toBe(1);
    expect(grades.of('')).toBe(1);
  });

  it("tags Studio's lines, so older-only lines can be left unvoiced", () => {
    const counting = studioLines(
      {
        ...skill,
        voiceLines: () => [{ text: 'ចែកនំ', base: 'Divide the cake.' }],
      },
      'km',
      [],
      [],
    );
    expect(counting.find((l) => l.text === 'ចែកនំ')?.grade).toBe(5);
  });
});
