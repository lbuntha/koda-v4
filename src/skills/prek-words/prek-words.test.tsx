import { act, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeActivitySmoke, describeSkillContract, describeSkillLocales, renderActivity } from "../kit/testing";
import { createMixer } from "../kit/early";
import { PICTURES } from "../kit/early/Picture";
import { skill } from ".";
import { SORT_MODES, TAP_MODES, sortQuestion, tapQuestion, type Art, type TapQuestion, type WordSetup } from "./internal/questions";
import { CLAPS, DESCRIBED, ENDS, RHYMES, SAME_SOUND, SENTENCES, SHORT, SIGHT, STARTS } from "./internal/words";
import { words } from "./internal/say";

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales("prek-words", { source: { dir: "src/skills/prek-words", helper: "tWords" } });

const many = (times: number, run: (mix: ReturnType<typeof createMixer>) => void) => { for (let i = 0; i < times; i += 1) run(createMixer()); };
const look = (art: Art) => JSON.stringify(art);
const named = (art: Art): string[] => (art.kind === "picture" || art.kind === "some" ? [art.name] : art.kind === "spell" ? [art.name, ...letters(art.text)] : art.kind === "story" ? [...art.items]
  : art.kind === "letter" ? letters(art.letter) : art.kind === "sentence" ? letters(art.text) : letters(art.text).map((n) => (art.paint ? `${n}-${art.paint}` : n)));
const letters = (text: string) => [...text.replace(/[ _]/g, "")].map((c) => `letter-${c === c.toUpperCase() ? "big" : "small"}-${c.toLowerCase()}`);
const setups: [string, WordSetup][] = [...TAP_MODES.map((mode): [string, WordSetup] => [mode, { mode }]), ...skill.lessons.filter((l) => l.activity.endsWith("/tap")).map((l): [string, WordSetup] => [l.id, (l.params as { question: WordSetup }).question])];

describe("mixed-up questions", () => {
  it.each(setups)("%s: one right answer, no twins, and a picture for everything", (_id, setup) => {
    many(60, (mix) => { for (const pace of [-1, 0, 1] as const) for (const n of [1, 2, 3]) {
      const q = tapQuestion(setup, n, pace, mix);
      expect(q.choices.length).toBeGreaterThanOrEqual(2);
      expect(q.choices.length).toBeLessThanOrEqual(4);
      expect(q.choices.filter((c) => c.right)).toHaveLength(1);
      expect(new Set(q.choices.map((c) => look(c.art))).size).toBe(q.choices.length);
      for (const art of [q.model?.art, ...q.choices.map((c) => c.art)]) if (art) for (const name of named(art)) expect(PICTURES, name).toContain(name);
      for (const line of [q.line, q.spoken, q.model?.label, ...q.choices.map((c) => c.label)]) if (line) expect(words(line)).not.toMatch(/skills\.|undefined|\{\w+\}/);
    } });
  });
  it.each(SORT_MODES)("sort %s: every box gets something, and has a picture", (mode) => {
    many(60, (mix) => { for (const n of [1, 2, 3]) {
      const q = sortQuestion({ mode }, n, 0, mix);
      expect(new Set(q.pieces.map((p) => p.bin))).toEqual(new Set(q.bins.map((b) => b.id)));
      for (const p of q.pieces) for (const name of named(p.art)) expect(PICTURES, name).toContain(name);
      for (const b of q.bins) for (const name of b.look.kind === "pair" ? b.look.names : b.look.kind === "picture" ? [b.look.name] : ["clap"]) expect(PICTURES, name).toContain(name);
    } });
  });
  /** The word a choice stands for. */
  const thing = (label: { key: string }) => label.key.replace("things.", "");
  const word = (q: TapQuestion) => q.line.words!.thing.replace("things.", "");
  const check = (mode: string, same: (a: string, b: string) => boolean) => many(120, (mix) => { for (const n of [1, 2, 3]) {
    const q = tapQuestion({ mode }, n, 0, mix);
    for (const c of q.choices) expect(same(word(q), thing(c.label)), `${mode}: ${word(q)} / ${thing(c.label)}`).toBe(c.right);
  } });
  const together = (sets: readonly (readonly string[])[]) => (a: string, b: string) => sets.some((s) => s.includes(a) && s.includes(b));
  it("only the right one rhymes, starts the same or ends the same", () => {
    check("rhyme", together(RHYMES));
    check("first-sound", together(Object.values(STARTS)));
    check("last-sound", together(Object.values(ENDS)));
  });
  it("no letter with the same sound is a wrong answer", () => {
    many(200, (mix) => { for (const pool of ["gockeurhl", undefined]) {
      const q = tapQuestion({ mode: "letter-sound", pool }, 3, 1, mix);
      const right = thing(q.choices.find((c) => c.right)!.label).replace("letters.", "");
      expect(STARTS[right]).toContain(word(q));
      for (const c of q.choices) if (!c.right) expect(SAME_SOUND[right] ?? "").not.toContain(c.label.key.replace("letters.", ""));
    } });
  });
  it("the words are what we say about them", () => {
    for (const [l, all] of Object.entries(STARTS)) for (const w of all) expect(w[0], w).toBe(l);
    for (const [l, all] of Object.entries(ENDS)) for (const w of all) expect(w.replace(/e$/, "").at(-1), w).toBe(l);
    for (const [v, all] of Object.entries(SHORT)) for (const w of all) { expect(w).toHaveLength(3); expect(w[1], w).toBe(v); }
    for (const { yes, no } of Object.values(DESCRIBED)) for (const w of yes) expect(no).not.toContain(w);
    expect(new Set(Object.values(CLAPS).flat()).size).toBe(Object.values(CLAPS).flat().length);
  });
  it("sentences use only small words already taught, and words with a picture", () => {
    const known = new Set<string>([...SIGHT.flat(), ...Object.values(SHORT).flat(), "jump", "at"]);
    for (const s of SENTENCES) for (const w of s.split(" ")) expect(known, s).toContain(w);
  });
});

it("every sentence any lesson can say is on the recording list", () => {
  const lines = skill.voiceLines!("en").map((l) => l.text);
  const listed = new Set(lines);
  expect(listed.size).toBe(lines.length);
  for (const text of listed) { expect(text).not.toMatch(/skills\.|undefined|\{\w+\}/); expect(text.split(" ").length, text).toBeLessThanOrEqual(9); }
  for (const lesson of skill.lessons) {
    const setup = (lesson.params as { question: WordSetup }).question;
    many(40, (mix) => { for (const n of [1, 2, 3, 4, 5]) {
      if (lesson.activity.endsWith("/tap")) { const q = tapQuestion(setup, n, 0, mix); expect(listed, lesson.id).toContain(words(q.spoken ?? q.line)); }
      else { const q = sortQuestion(setup, n, 0, mix); expect(listed).toContain(words(q.line)); for (const p of q.pieces) expect(listed).toContain(words(p.label)); }
    } });
  }
});

it("every lesson opens", () => {
  for (const lesson of skill.lessons) {
    const h = renderActivity(skill.activities[lesson.activity.split("/")[1]], { params: lesson.params as Record<string, unknown> });
    expect(h.text(), lesson.id).not.toMatch(/skills\.|\{\w+\}/);
    h.unmount();
  }
});

describe("playing", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  it("says a word in two parts, but writes only the question", async () => {
    const h = renderActivity(skill.activities.tap, { features: { koda_first: false }, params: { mode: "blend" } });
    await later(10);
    expect(String(h.koda.calls.find((c) => c.name === "speech.say")!.args[0])).toMatch(/^[A-Z], \w+\. What word is it\?$/);
    expect(h.text()).toContain("Listen. What word is it?");
    expect(h.text()).not.toMatch(/[A-Z], (at|og|un)\./);
  });
  it("finishes a round", async () => {
    const h = renderActivity(skill.activities.tap, { features: { koda_first: false }, settings: { praiseMs: 0 }, params: { mode: "name", pool: "animals" } });
    for (let n = 1; n <= 3; n += 1) {
      await later(10);
      const line = String(h.koda.calls.filter((c) => c.name === "speech.say").at(-1)!.args[0]);
      fireEvent.click(h.screen.getByRole("button", { name: line.match(/the (\w+)\.$/)![1] }));
      await later(800);
    }
    expect(h.results).toEqual([expect.objectContaining({ stars: 3 })]);
  });
});
