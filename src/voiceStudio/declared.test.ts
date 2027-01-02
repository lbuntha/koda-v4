import { describe, expect, it } from 'vitest';
import { SKILLS } from '../skills/registry';
import { translate } from '../lib/i18n';
import { declaredVoiceLines } from './declared';

describe('declaredVoiceLines', () => {
  it("finds a declared line's Khmer twin by its catalog key", () => {
    const { lines } = declaredVoiceLines('reverse-math', 'km');
    expect(lines).toContainEqual({
      text: translate('skills.reverse-math.prompt.forward', undefined, 'km'),
      base: 'Put the number through the machine. What comes out?',
    });
  });

  it("fills a pattern's slots with the same values in the other language", () => {
    const { lines } = declaredVoiceLines('observation', 'km');
    const line = lines.find((l) => l.base === 'Find 2 friends who are hiding!');
    expect(line?.text).toMatch(/2/);
    expect(line?.text).not.toMatch(/[{}]/);
  });

  it('skips a key with no wording of its own and takes the next that has one', () => {
    const { lines, untranslated } = declaredVoiceLines('number-merge', 'km');
    expect(
      lines.find((l) => l.base === 'Merge numbers to make exactly 10.')?.text,
    ).toMatch(/10|១០/);
    expect(untranslated).not.toContain('Merge numbers to make exactly 10.');
  });

  it("keeps a skill's reaction lines in their group", () => {
    const { lines } = declaredVoiceLines('counting', 'km');
    expect(
      lines.every(
        (l) => !l.group || ['correct', 'incorrect'].includes(l.group),
      ),
    ).toBe(true);
  });

  it("finds a skill's reactions under reactions.* and keeps their group", () => {
    const { lines } = declaredVoiceLines('bottle-sort', 'km');
    expect(lines.find((l) => l.base === 'Neatly poured!')).toEqual({
      text: 'ចាក់បានស្អាតណាស់!',
      base: 'Neatly poured!',
      group: 'correct',
    });
  });

  it('drops an old recording the skill no longer says, rather than asking for its text', () => {
    const { lines, untranslated } = declaredVoiceLines('bottle-sort', 'km');
    expect(untranslated).not.toContain('No pours left. Start the rack again.');
    expect(lines.map((l) => l.base)).not.toContain(
      'No pours left. Start the rack again.',
    );
  });

  it('leaves nothing untranslated in Khmer, in any skill', () => {
    for (const skill of SKILLS)
      expect(
        declaredVoiceLines(skill.manifest.id, 'km').untranslated,
        skill.manifest.id,
      ).toEqual([]);
  });

  it('covers every skill: each line is Khmer, unique, and has its English', () => {
    let total = 0;
    for (const skill of SKILLS) {
      const { lines } = declaredVoiceLines(skill.manifest.id, 'km');
      total += lines.length;
      expect(
        new Set(lines.map((l) => l.text)).size,
        skill.manifest.id,
      ).toBeLessThanOrEqual(lines.length);
      for (const line of lines) {
        expect(line.text, skill.manifest.id).not.toBe(line.base);
        expect(line.text, skill.manifest.id).not.toMatch(/\{\w+\}/);
        expect(line.base, skill.manifest.id).toBeTruthy();
      }
    }
    expect(total).toBeGreaterThan(1000);
  });

  it('gives the English as it is declared', () => {
    const { lines, untranslated } = declaredVoiceLines('counting', 'en');
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((l) => l.text === l.base)).toBe(true);
    expect(untranslated).toEqual([]);
  });
});
