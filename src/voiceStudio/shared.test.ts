import { afterEach, describe, expect, it } from 'vitest';

import { catalogMessages, setOverrides, translate } from '../lib/i18n';
import { lineKey, type StudioLine } from './lines';
import { buildRows, wordsOf } from './rows';
import {
  commonLines,
  sharedLines,
  twoWordings,
  withCommon,
  type AllLines,
} from './shared';
import { WordingIndex, wordingKeys } from './wording';

const line = (
  text: string,
  base: string,
  more: Partial<StudioLine> = {},
): StudioLine => ({
  text: lineKey(text),
  base,
  source: 'skill',
  status: 'missing',
  changed: false,
  grade: 1,
  ...more,
});
const all: AllLines = new Map([
  [
    'a',
    [
      line('កែវ', 'Cup'),
      line('ថ្ម', 'Rock'),
      line('ល្អ!', 'Good!', { group: 'correct' }),
      line('cat', 'cat'),
    ],
  ],
  [
    'b',
    [
      line('កែវ', 'Glass', { grade: 0 }),
      line('ដុំថ្ម', 'Rock'),
      line('ល្អ!', 'Good!', { group: 'correct' }),
      line('cat', 'cat'),
    ],
  ],
]);

afterEach(() => setOverrides({}));

describe('common sounds', () => {
  it('finds sentences two skills say, and leaves out praise and English words', () => {
    const shared = sharedLines(all, 'km');
    expect([...shared.keys()]).toEqual(['កែវ']);
    expect(shared.get('កែវ')).toMatchObject({
      skills: ['a', 'b'],
      otherBases: ['Glass'],
      grade: 0,
    });
    expect(sharedLines(all, 'en').size).toBe(0);
  });

  it('uses the common recording, unless the skill recorded its own', () => {
    const shared = sharedLines(all, 'km');
    const row = {
      text: 'កែវ',
      base: 'Cup',
      clipId: 'c',
      status: 'approved' as const,
    };
    const [cup] = withCommon('a', all.get('a')!, [row], shared);
    expect(cup).toMatchObject({ owner: 'common', status: 'approved' });
    const [own] = withCommon(
      'a',
      [line('កែវ', 'Cup', { saved: row, status: 'draft' })],
      [row],
      shared,
    );
    expect(own).toMatchObject({ owner: 'a', status: 'draft' });
  });

  it('lists praise, numbers and shared lines together, each with its kind', () => {
    const kinds = new Map(
      commonLines('km', [], sharedLines(all, 'km')).map((l) => [
        l.base,
        l.kind,
      ]),
    );
    expect(kinds.get('Great job!')).toBe('praise');
    expect(kinds.get('seven')).toBe('numbers');
    expect(kinds.get('Cup')).toBe('names');
    expect(kinds.get('Up the stairs')).toBe('world');
  });

  it('lets a correction reach the praise and number words', () => {
    setOverrides({ km: { 'voice.common.numbers.7': 'ប្រាំពីរ ថ្មី' } });
    expect(
      commonLines('km', [], new Map()).find((l) => l.base === 'seven')?.text,
    ).toBe('ប្រាំពីរ ថ្មី');
  });

  it('finds English said two ways', () => {
    expect(twoWordings(all, 'km').map((w) => w.base)).toContain('Rock');
  });
});

describe('the sentence behind a line', () => {
  const index = new WordingIndex(
    'skills.addition.',
    'km',
    new WordingIndex('', 'km'),
  );
  // Any addition message with two number slots.
  const key = [...catalogMessages('km')].find(
    ([k, m]) =>
      k.startsWith('skills.addition.') &&
      typeof m === 'string' &&
      (m.match(/\{\w+\}/g) ?? []).length === 2 &&
      m.replace(/\{\w+\}/g, '').length > 12,
  )![0];
  const names = [...wordsOf('km', key).matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  const said = (x: number, y: number) => {
    const vars = { [names[0]]: x, [names[1]]: y };
    return line(
      translate(key, vars, 'km'),
      lineKey(translate(key, vars, 'en')),
    );
  };

  it('makes one row of its versions', () => {
    const rows = buildRows([said(2, 3), said(4, 1)], 'km', index);
    expect(rows).toHaveLength(1);
    expect(rows[0].lines).toHaveLength(2);
    expect(rows[0].text).toBe(wordsOf('km', rows[0].wordings[0].key));
  });

  it('corrects every copy of a shared sentence, and no other', () => {
    const wording = new WordingIndex('', 'km').find(
      'ដល់វេនអ្នកហើយ!',
      'Your turn!',
    )!;
    const keys = wordingKeys(wording, ['grade1-math', 'grade2-english'], 'km');
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(wordsOf('km', k)).toBe('ដល់វេនអ្នកហើយ!');
  });

  it('corrects a number word in the common list and in the skills that say it', () => {
    const wording = new WordingIndex('', 'km').find('មួយ', 'one')!;
    const keys = wordingKeys(wording, ['grade1-math', 'grade2-math'], 'km');
    expect(keys).toContain('voice.common.numbers.1');
  });
});
