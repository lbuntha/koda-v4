import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PreferencesAPI } from "../../../lib/preferences";
import type { Skill, VoiceLine, WorksheetSource } from "../../types";
import type { Asker } from "../board/ask";
import { ArtView } from "../board/art";
import { exampleOf, judge, ready, slipOf, solutionOf, startOf, tapsFor, waysToPay } from "../board/answers";
import { setupOf, signature, type Art, type Params, type Question, type Unit } from "../board/question";
import { ReplyBoard } from "../board/replies";
import { answerOf } from "../board/sheet";
import { sayWith, WordsProvider } from "../board/words";
import { renderActivity } from "./renderActivity";

export interface BoardChecks {
  skill: Skill;
  makers: Unit;
  ask: Asker;
  sheet: WorksheetSource<Params>;
  t(key: string, vars?: Record<string, string | number>): string;
  /** Every sentence the skill lists for recording. */
  lines(lang: string): VoiceLine[];
  en: { ask: object };
  km: { ask: object };
  /** The biggest number a child is asked to write. */
  most: number;
}

const pictures = new Set(Object.keys(import.meta.glob("../early/pictures/*.webp")).map((p) => p.replace(/^.*prek-|\.webp$/g, "")));
const about = (q: Question) => `${q.mode} ${JSON.stringify([q.art, q.reply])}`;
/** Every question a lesson can ask, many times over. */
export const eachQuestion = ({ fresh }: Asker, modes: string[], times: number, look: (q: Question, step: number) => void) => {
  for (const mode of modes) for (let i = 0; i < times; i += 1) {
    const step = (i % 5) + 1, draft = fresh(mode, step, (i % 3) as 0 | 1 | 2);
    look({ id: "", mode, taskKind: "", expected: "", ask: { key: `ask.${mode}` }, ...draft } as Question, step);
  }
};
const calculate = (side: string): number => side.split("+").reduce((sum, part) => sum + part.split("−").map((p) => p.split("×").map((x) => x.split("÷").map(Number).reduce((a, b) => a / b)).reduce((a, b) => a * b)).reduce((a, b) => a - b), 0);
/** 2 m 35 cm is 235 when every number has its unit. */
const UNITS: Record<string, number> = { km: 100000, m: 100, dm: 10, cm: 1, kg: 1000, g: 1, L: 1000, mL: 1 };
const AMOUNT = /(\d+) (km|cm|dm|mL|kg|m|g|L)\b/g;
const plainOf = (line: string): string => {
  const numbers = line.match(/\d+/g)?.length ?? 0, amounts = line.match(AMOUNT)?.length ?? 0;
  return numbers === amounts ? line.replace(AMOUNT, (_, n, unit) => String(Number(n) * UNITS[unit])).replace(/(\d) (?=\d)/g, "$1+") : line.replace(AMOUNT, "$1");
};
const named = (art: Art | undefined): string[] => (art ? [...JSON.stringify(art).matchAll(/"(?:name|a|b)":"([^"]+)"|"(?:names|things)":\[([^\]]+)\]/g)].flatMap((m) => (m[1] ? [m[1]] : m[2].replace(/"/g, "").split(","))) : []);

/** Checks every question a skill puts on the work board, the same way in every grade. */
export function checkBoard({ skill, makers, ask, sheet, t, lines, en, km, most }: BoardChecks): void {
  const { demoOf, questionFor } = ask, said = sayWith(t), boardLessons = skill.lessons.filter((l) => l.activity === `${skill.manifest.id}/board`);
  const MODES = Object.keys(makers), LESSONS = MODES.filter((m) => !m.endsWith("challenge")), first = LESSONS.find((m) => slipOf(demoOf(m)))!;
  const each = (times: number, look: (q: Question, step: number) => void) => eachQuestion(ask, MODES, times, look);

  describe("the board: its questions", () => {
  it("has a maker for every lesson and every challenge", () => {
    const setups = boardLessons.map((l) => setupOf(l.params as Params));
    expect(new Set(setups.flatMap((s) => (s.practice ? [s.challenge!] : [s.mode!])))).toEqual(new Set(MODES));
    for (const s of setups) if (s.practice) expect(s.modes!.length).toBeGreaterThanOrEqual(3);
  });

  it("can be answered, and is never right before the child has done anything", () => {
    each(60, (q) => {
      const done = solutionOf(q.reply), start = startOf(q.reply), at = about(q);
      expect(judge(q.reply, done), at).toEqual({ is: "right" });
      expect(ready(q.reply, done), at).toBe(true);
      expect(ready(q.reply, start) && judge(q.reply, start).is === "right", at).toBe(false);
    });
  });

  it("writes lines that are true", () => {
    each(60, (q) => {
      if (q.reply.type !== "write") return;
      const filled = [...q.reply.want];
      for (const line of q.reply.lines) {
        const whole = plainOf(line.replace(/□/g, () => filled.shift()!).replace(/ ៛/g, "").replace(/(\d),(\d{3})/g, "$1$2"));
        if (/^[\d\s+−×÷=]+$/.test(whole) && whole.includes("=")) { const sides = whole.split("=").map(calculate); expect(new Set(sides).size, `${about(q)} ${whole}`).toBe(1); }
        if (whole.includes("<")) { const n = whole.split("<").map(Number); expect(n[0] < n[1] && n[1] < n[2], whole).toBe(true); }
      }
      for (const w of q.reply.want) expect(Number.isInteger(Number(w)) && Number(w) >= 0 && Number(w) <= most, about(q)).toBe(true);
    });
  });

  it("offers different answers, and only one that is right", () => {
    each(60, (q) => {
      const { reply } = q;
      if (reply.type === "choose") {
        // Two cards that look the same would both be right.
        const faces = reply.options.map((o) => JSON.stringify(o));
        expect(new Set(faces).size, about(q)).toBe(faces.length);
        expect(faces[reply.right], about(q)).toBeDefined();
      }
      if (reply.type === "sort") { expect(new Set(reply.cards.map((c) => c.bin)).size, about(q)).toBeGreaterThan(1); expect(reply.cards.length).toBeLessThanOrEqual(6); }
      if (reply.type === "order") expect(new Set(reply.cards.map((c) => JSON.stringify(c))).size, about(q)).toBe(reply.cards.length);
    });
  });

  it("uses pictures that are there", () => {
    each(40, (q) => {
      const cards = q.reply.type === "choose" ? q.reply.options : q.reply.type === "sort" ? q.reply.cards.map((c) => c.art) : q.reply.type === "order" ? q.reply.cards : [];
      const names = [q.art, ...cards].flatMap(named), poly = JSON.stringify([q.art, cards]).includes('"poly"');
      if ("name" in q.reply && q.reply.name) names.push(q.reply.name);
      if (!poly) for (const n of names.filter((n) => !n.startsWith("@") && !/^\d+$/.test(n))) expect(pictures, about(q)).toContain(n);
    });
  });

  it("does not repeat in a round, and never asks Koda's own example", () => {
    const again = new Set<string>();
    for (const mode of LESSONS) for (let round = 0; round < 45; round += 1) {
      const asked = [1, 2, 3, 4, 5].map((i) => questionFor({ mode, questionsPerRound: 5 }, i, ([-1, 0, 1] as const)[round % 3])).map((q) => signature({ ...q, ask: undefined }));
      if (new Set(asked).size < 5 || asked.includes(signature({ ...demoOf(mode), ask: undefined }))) again.add(mode);
    }
    expect([...again]).toEqual([]);
  });

  it("gives a race the same questions, and practice every lesson with the challenge last", () => {
    for (const mode of LESSONS) {
      const raced = () => [1, 2, 3, 4, 5].map((i) => JSON.stringify(questionFor({ mode, seed: "room" }, i).reply));
      expect(raced()).toEqual(raced());
    }
    for (const l of boardLessons.filter((x) => x.id.endsWith("practice"))) {
      const { modes, challenge } = setupOf(l.params as Params), asked = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => questionFor(l.params as Params, i));
      expect(asked[7].mode).toBe(challenge);
      expect(new Set(asked.slice(0, 7).map((q) => q.mode))).toEqual(new Set(modes));
      expect(asked.some((q) => q.slip)).toBe(false);
    }
  });

  it("asks a whole question from any place in a worksheet, which counts from 0", () => {
    for (const l of boardLessons) for (const i of [0, 5, 9]) {
      expect(JSON.stringify(questionFor(l.params as Params, i, 0, true)), `${l.id} ${i}`).not.toMatch(/NaN|undefined|null/);
    }
  });

  });

describe("the board: Koda's own work", () => {
  it("shows an example that ends right", () => {
    for (const mode of LESSONS) {
      const { reply } = demoOf(mode), { before, after } = exampleOf(reply);
      expect(judge(reply, after), mode).toEqual({ is: "right" });
      if (reply.type !== "choose") expect(ready(reply, before) && judge(reply, before).is === "right", mode).toBe(false);
    }
  });
  it("slips in a way that is wrong, and only for a child who is doing well", () => {
    each(40, (q) => {
      const slip = slipOf(q);
      if (!slip) return;
      expect(judge(q.reply, slip).is, about(q)).not.toBe("right");
      expect(ready(q.reply, slip, slip), about(q)).toBe(false);
      expect(ready(q.reply, solutionOf(q.reply), slip), about(q)).toBe(true);
    });
    expect(questionFor({ mode: first }, 3, 0).slip).toBe(true);
    expect(questionFor({ mode: first }, 3, -1).slip).toBeFalsy();
  });
});

describe("the board: words", () => {
  it("lists every sentence for recording, in both languages", () => {
    const all = new Set(lines("en").map((l) => l.text));
    each(30, (q) => expect(all, q.mode).toContain(said(q.ask)));
    for (const mode of LESSONS) expect(all).toContain(said(demoOf(mode).ask));
    for (const l of lines("km")) expect(l.text).toMatch(/[ក-៿]/);
    for (const l of all) expect(l, l).not.toMatch(/\{|undefined|skills\./);
  });
  it("keeps every question short", () => {
    for (const [key, text] of Object.entries(en.ask)) if (typeof text === "string") expect(text.split(" ").length, `${key}: ${text}`).toBeLessThanOrEqual(16);
    for (const text of Object.values(km.ask)) if (typeof text === "string") expect(text).not.toMatch(/ឯង/);
  });
  it("prints every question, with its answer", () => {
    for (const mode of MODES) for (let i = 1; i <= 5; i += 1) {
      const q = sheet.build({ mode }, i, new Set(), { current: null }) as Question;
      expect(q.slip, mode).toBeFalsy();
      expect(answerOf(q.reply, said), about(q)).toMatch(/\S/);
      expect(sheet.printed!(q)!.text, mode).not.toMatch(/\btap\b|skills\.|undefined/i);
      const { container } = render(<>{sheet.figure!(q)}</>);
      expect(container.innerHTML, about(q)).not.toMatch(/skills\.|board\.[a-z]|NaN|undefined/);
      cleanup();
    }
  });
});

describe("the board: played", () => {
  beforeEach(() => { vi.useFakeTimers(); PreferencesAPI.reset(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  const find = (name: string) => document.querySelector<HTMLButtonElement>(`[data-early="${name}"]`);
  const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

  // Every lesson by its own buttons, in a race so that the questions are known beforehand.
  it.each(MODES)("%s is answered with its own buttons", async (mode) => {
    const params = { mode, seed: "played", questionsPerRound: 2 };
    const { results } = renderActivity(skill.activities.board, { params, features: { koda_first: false, audio_speech: false } });
    for (let i = 1; i <= 2; i += 1) {
      const { reply } = questionFor(params, i);
      for (const name of tapsFor(reply)) {
        const button = find(name);
        expect(button, `${mode} ${name} ${JSON.stringify(reply)}`).not.toBeNull();
        expect(button!.disabled, `${mode} ${name} is off ${JSON.stringify(reply)}`).toBeFalsy();
        fireEvent.click(button!);
      }
      if (reply.type !== "choose") { expect(find("check")!.disabled, `${mode} ${JSON.stringify(reply)}`).toBe(false); fireEvent.click(find("check")!); }
      if (reply.type === "pay" && reply.ways > 1) {
        expect(judge(reply, startOf(reply)).is).toBe("wrong");
        await wait(4500);
        for (const way of waysToPay(reply).slice(1, reply.ways)) {
          way.forEach((v) => fireEvent.click(find(`money-${v}`)!));
          fireEvent.click(find("check")!);
          await wait(4500);
        }
      }
      expect(document.body.innerHTML).not.toMatch(/skills\.|board\.|NaN|undefined/);
      await wait(4500);
      const next = [...document.querySelectorAll("button")].find((b) => /^(next|finish|continue)/i.test(b.textContent!.trim()));
      if (next) { fireEvent.click(next); await wait(600); }
    }
    expect(results, mode).toHaveLength(1);
    expect(results[0], mode).toMatchObject({ accuracy: 1 });
  });
});

it("draws every answer board and picture without a blank", () => {
  const nothing = () => undefined;
  each(6, (q) => {
    const { container } = render(<WordsProvider value={said}>{q.art && <ArtView art={q.art} />}<ReplyBoard reply={q.reply} made={solutionOf(q.reply)} live solved={false} shaking={null} move={nothing} choose={nothing} /></WordsProvider>);
    expect(container.innerHTML, about(q)).not.toMatch(/skills\.|board\.[a-z]|NaN|undefined/);
    for (const b of container.querySelectorAll("button")) expect(b.getAttribute("aria-label") || b.textContent, about(q)).toBeTruthy();
    cleanup();
  });
});
}
