import { describe, expect, it } from "vitest";
import voiceJson from "./voice.json";
import lessons from "./lessons.json";
import { skill } from ".";

/**
 * The spoken inventory and the engines agree.
 *
 * Two failures this catches, both silent. A phrase declared here but never said
 * is recorded in Phase 15 and never played — minutes of studio time, and a
 * voice file nothing reaches. A phrase the engine says but never declares is
 * the opposite: it falls through to live TTS for ever, which on an unstable
 * connection is a child tapping and hearing nothing.
 */

const voice: { phrases: string[] } = voiceJson;

describe("the voice inventory matches what the engines say", () => {
  /*
   * A refused move answers with a sound, so no engine has a fixed line of its
   * own. What is recorded is the teaching, listed by `voiceLines`.
   */
  it("leaves the fixed lines to the teaching list", () => {
    expect(voice.phrases).toEqual([]);
    const lines = skill.voiceLines!("en");
    expect(lines.length).toBeGreaterThan(300);
    for (const { text } of lines) expect(text).not.toMatch(/skills\.|\{\w+\}/);
  });

  /*
   * Anything with a number in it is spoken live, never recorded.
   *
   * "Ten times eight is eighty" cannot be a clip — there are a hundred and
   * forty-four of them — so those lines go through TTS by design (§8). A
   * template that found its way into `phrases` would be a recording request
   * for a sentence that never repeats.
   */
  it("keeps the numbers out of the recorded inventory", () => {
    for (const phrase of voice.phrases) {
      expect(phrase, `"${phrase}" carries a number and cannot be one clip`).not.toMatch(/\d/);
      expect(phrase).not.toMatch(/\$\{/);
    }
  });

  it("leaves the number words to the common pack", () => {
    const numbers = ["one", "two", "three", "four", "five", "ten"];
    for (const word of numbers) {
      expect(
        voice.phrases.some((phrase) => phrase.toLowerCase() === `${word}.`),
        `"${word}" belongs to the common pack, not to this skill`,
      ).toBe(false);
    }
  });

  it("gives every teaching lesson a line to open with", () => {
    for (const lesson of lessons.lessons) {
      const play = lesson.params.play as { audioPrompt?: string };
      const question = lesson.params.question as { practice?: boolean };
      if (question.practice) continue;
      expect(play.audioPrompt, `${lesson.id} opens silently`).toBeTruthy();
    }
  });

  /*
   * And gives a practice lesson no line at all.
   *
   * Practice is retrieval without help, so `useSkillRound` is handed no intro
   * and the read-aloud control is not rendered — an `audioPrompt` on one of
   * these would be recorded in the voice pass and then never played, which is
   * the same waste as a switch nothing reads.
   */
  it("declares nothing for the lessons that stay silent", () => {
    const practice = lessons.lessons.filter(
      (lesson) => (lesson.params.question as { practice?: boolean }).practice,
    );
    expect(practice.length, "no practice lessons found").toBeGreaterThan(0);
    for (const lesson of practice) {
      const play = lesson.params.play as { audioPrompt?: string; kidTip?: string };
      expect(play.audioPrompt, `${lesson.id} declares a line it never speaks`).toBeUndefined();
      expect(play.kidTip, `${lesson.id} declares a hint it never shows`).toBeUndefined();
    }
  });
});
