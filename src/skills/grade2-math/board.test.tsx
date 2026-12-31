import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import course from "../../curriculum/course.json";
import { PreferencesAPI } from "../../lib/preferences";
import { renderActivity } from "../kit/testing";
import { skill } from ".";
import { ArtView, said } from "./boards/art";
import { exampleOf, givenAs, judge, ready, slipOf, solutionOf, startOf, waysToPay } from "./internal/answers";
import { demoOf, fresh, questionFor } from "./internal/ask";
import { answerOf, boardSheet } from "./internal/boardSheet";
import { edgesOf, finishSides, hasFourSides } from "./internal/geometry";
import { inWords } from "./internal/numerals";
import { setupOf, signature, type Art, type Params, type Question, type Reply } from "./internal/question";
import { voiceLines } from "./internal/spoken";
import { MAKERS } from "./internal/units";
import en from "./locales/en.json";
import km from "./locales/km.json";
import { ReplyBoard } from "./replies";

const MODES = Object.keys(MAKERS), LESSONS = MODES.filter((m) => !m.endsWith("challenge"));
const pictures = new Set(Object.keys(import.meta.glob("../kit/early/pictures/*.webp")).map((p) => p.replace(/^.*prek-|\.webp$/g, "")));
const about = (q: Question) => `${q.mode} ${JSON.stringify([q.art, q.reply])}`;
/** Every question a lesson can ask, many times over. */
const each = (times: number, look: (q: Question, step: number) => void, modes = MODES) => {
  for (const mode of modes) for (let i = 0; i < times; i += 1) {
    const step = (i % 5) + 1, draft = fresh(mode, step, (i % 3) as 0 | 1 | 2);
    look({ id: "", mode, taskKind: "", expected: "", ask: { key: `ask.${mode}` }, ...draft } as Question, step);
  }
};
const calculate = (side: string): number => side.split("+").reduce((sum, part) => sum + part.split("−").map((p) => p.split("×").map((x) => x.split("÷").map(Number).reduce((a, b) => a / b)).reduce((a, b) => a * b)).reduce((a, b) => a - b), 0);
const named = (art: Art | undefined): string[] => (art ? [...JSON.stringify(art).matchAll(/"(?:name|a|b)":"([^"]+)"|"(?:names|things)":\[([^\]]+)\]/g)].flatMap((m) => (m[1] ? [m[1]] : m[2].replace(/"/g, "").split(","))) : []);

describe("Grade 2 board: the lessons", () => {
  it("has a maker for every lesson and every challenge", () => {
    const setups = skill.lessons.filter((l) => l.activity === "grade2-math/board").map((l) => setupOf(l.params as Params));
    expect(new Set(setups.flatMap((s) => (s.practice ? [s.challenge!] : [s.mode!])))).toEqual(new Set(MODES));
    for (const s of setups) if (s.practice) expect(s.modes!.length).toBeGreaterThanOrEqual(3);
  });

  it("is on the path once, in the plan's order, with practice in a unit of its own", () => {
    const refs = course.units.map((u) => u.lessons.filter((id) => id.startsWith("grade2-math/"))).filter((l) => l.length);
    expect(refs.map((l) => l.length)).toEqual(Array.from({ length: 23 }, () => [6, 1]).flat());
    expect(refs.flat()).toEqual(skill.lessons.map((l) => `grade2-math/${l.id}`));
    for (const l of skill.lessons) expect(setupOf(l.params as Params).questionsPerRound, l.id).toBe(l.id.endsWith("practice") ? 8 : 5);
  });

  it("never lets a core lesson wait for an extra one", () => {
    const extra = new Set(skill.lessons.filter((l) => setupOf(l.params as Params).path === "extra").map((l) => l.conceptKey));
    for (const l of skill.lessons) if (!extra.has(l.conceptKey)) expect((l.requires ?? []).filter((r) => extra.has(r)), l.id).toEqual([]);
  });
});

describe("Grade 2 board: the questions", () => {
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
        const whole = line.replace(/□/g, () => filled.shift()!).replace(/ ៛| cm| m\b/g, "").replace(/(\d),(\d{3})/g, "$1$2");
        if (/^[\d\s+−×÷=]+$/.test(whole) && whole.includes("=")) { const sides = whole.split("=").map(calculate); expect(new Set(sides).size, `${about(q)} ${whole}`).toBe(1); }
        if (whole.includes("<")) { const n = whole.split("<").map(Number); expect(n[0] < n[1] && n[1] < n[2], whole).toBe(true); }
      }
      for (const w of q.reply.want) expect(Number.isInteger(Number(w)) && Number(w) >= 0 && Number(w) <= 1000, about(q)).toBe(true);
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

  it("keeps the sizes Grade 2 works with", () => {
    each(80, ({ reply, mode }) => {
      const at = `${mode} ${JSON.stringify(reply)}`;
      if (reply.type === "column") { expect(reply.a, at).toBeLessThanOrEqual(999); expect(reply.op === "+" ? reply.a + reply.b : reply.a - reply.b, at).toBeGreaterThanOrEqual(0); expect(reply.op === "+" ? reply.a + reply.b : reply.a, at).toBeLessThanOrEqual(1000); }
      if (reply.type === "share") expect(reply.things, at).toBeLessThanOrEqual(30);
      if (reply.type === "mark") expect(reply.want >= reply.from && reply.want <= reply.to, at).toBe(true);
      if (reply.type === "chart") expect(Math.max(...reply.want) / reply.each, at).toBeLessThanOrEqual(10);
      if (reply.type === "dots") expect(hasFourSides(finishSides(reply.begin)), at).toBe(true);
      if (reply.type === "edges") expect(edgesOf(reply.cols, reply.rows, reply.bite).some((e) => !e.outside), at).toBe(true);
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
    for (const l of skill.lessons.filter((x) => x.id.endsWith("practice") && x.activity === "grade2-math/board")) {
      const { modes, challenge } = setupOf(l.params as Params), asked = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => questionFor(l.params as Params, i));
      expect(asked[7].mode).toBe(challenge);
      expect(new Set(asked.slice(0, 7).map((q) => q.mode))).toEqual(new Set(modes));
      expect(asked.some((q) => q.slip)).toBe(false);
    }
  });

  it("asks a whole question from any place in a worksheet, which counts from 0", () => {
    for (const l of skill.lessons.filter((x) => x.activity === "grade2-math/board")) for (const i of [0, 5, 9]) {
      expect(JSON.stringify(questionFor(l.params as Params, i, 0, true)), `${l.id} ${i}`).not.toMatch(/NaN|undefined|null/);
    }
  });

  it("says numbers in words", () => {
    expect(inWords(305)).toMatch(/three hundred/i);
    expect(inWords(1000)).toMatch(/thousand/i);
  });
});

describe("Grade 2 board: Koda's own work", () => {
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
    expect(questionFor({ mode: "m01-02" }, 3, 0).slip).toBe(true);
    expect(questionFor({ mode: "m01-02" }, 3, -1).slip).toBeFalsy();
  });
});

describe("Grade 2 board: words", () => {
  it("lists every sentence for recording, in both languages", () => {
    const lines = new Set(voiceLines("en").map((l) => l.text));
    each(30, (q) => expect(lines, q.mode).toContain(said(q.ask)));
    for (const mode of LESSONS) expect(lines).toContain(said(demoOf(mode).ask));
    for (const l of voiceLines("km")) expect(l.text).toMatch(/[ក-៿]/);
    for (const l of lines) expect(l, l).not.toMatch(/\{|undefined|skills\./);
  });
  it("keeps every question short", () => {
    for (const [key, text] of Object.entries(en.ask)) expect(text.split(" ").length, `${key}: ${text}`).toBeLessThanOrEqual(16);
    for (const text of Object.values(km.ask)) expect(text).not.toMatch(/ឯង/);
  });
  it("prints every question, with its answer", () => {
    for (const mode of MODES) for (let i = 1; i <= 5; i += 1) {
      const q = boardSheet.build({ mode }, i, new Set(), { current: null }) as Question;
      expect(q.slip, mode).toBeFalsy();
      expect(answerOf(q.reply), about(q)).toMatch(/\S/);
      expect(boardSheet.printed!(q)!.text, mode).not.toMatch(/\btap\b|skills\.|undefined/i);
      const { container } = render(<>{boardSheet.figure!(q)}</>);
      expect(container.innerHTML, about(q)).not.toMatch(/skills\.|NaN|undefined/);
      cleanup();
    }
  });
});

/** The buttons a child presses to answer, in order. */
function tapsFor(reply: Reply): string[] {
  const done = solutionOf(reply), start = startOf(reply), n = (count: number, name: string) => Array<string>(Math.max(0, count)).fill(name);
  const type = () => done.boxes.flatMap((v, i) => (v ? [...(done.boxes.length > 1 ? [`box-${i}`] : []), ...[...v].map((d) => `key-${/\d/.test(d) && d <= "9" ? d : d.charCodeAt(0) - 0x17e0}`)] : []));
  switch (reply.type) {
    case "write": return [...type(), ...(reply.verdict === undefined ? [] : [`say-${done.held}`])];
    case "column": return type();
    case "guess": return ["guess-0", ...type()];
    case "tiles": return done.list.map((i) => `tile-${i}`);
    case "choose": return [`choice-${reply.right}`];
    case "order": return done.list.map((i) => `card-${i}`);
    case "sort": return done.list.flatMap((bin, i) => [`card-${i}`, `bin-${bin}`]);
    case "pay": return (done.first ?? done.list).map((v) => `money-${v}`);
    case "hop": return [...n(done.list[0], "hop"), ...type()];
    case "mark": { const from = start.list[0] ?? reply.from, steps = (done.list[0] - from) / reply.by, tens = reply.look === "seats" ? Math.floor(steps / 10) : 0; return [...n(tens, "row-on"), ...n(steps - tens * 10, "on")]; }
    case "clock": { let left = (done.list[0] - start.list[0] + 720) % 720; return [...reply.steps].sort((a, b) => b - a).flatMap((by) => { const k = Math.floor(left / by); left -= k * by; return n(k, `on-${by}`); }); }
    case "share": return [...done.list.flatMap((v, i) => [...(!reply.plates && i ? ["new-group"] : []), ...n(v, `plate-${i}`)]), ...type()];
    case "array": return reply.goal === "turn" ? ["turn", ...type()] : ([0, 1] as const).flatMap((i) => { const d = done.list[i] - start.list[i]; return n(Math.abs(d), `${i ? "cols" : "rows"}-${d > 0 ? "more" : "less"}`); });
    case "chart": return done.list.flatMap((v, i) => n(v, `more-${i}`));
    case "cut": return done.list.map((v) => `cut-${v}`);
    case "paint": return done.list.flatMap((v, i) => n(v, `square-${i}`));
    case "dots": return done.list.filter((d) => !reply.begin.includes(d)).map((d) => `dot-${d}`);
    case "edges": return done.list.map((i) => `edge-${i}`);
    case "turn": return n((4 - start.list[0]) % 4, "turn");
    case "pairs": return [...n(done.list[0], "pair"), `say-${done.held}`];
    case "frames": return [...n(done.list[0], "one-more"), ...type()];
    case "fill": return [...n(done.list[0], "pour"), ...type()];
    case "blocks": {
      if (reply.goal === "build") return ([0, 1, 2] as const).flatMap((p) => n(done.list[p], `add-${p}-more`));
      if (reply.goal === "other") return [reply.start[0] ? "open-0" : "open-1"];
      const now = [...reply.start], taps: string[] = [];
      if (reply.goal === "trade") { for (const p of [2, 1]) while (now[p] >= 10) { now[p] -= 10; now[p - 1] += 1; taps.push(`trade-${p}`); } return [...taps, ...type()]; }
      const take = reply.take!, open = (p: number) => { if (now[p] < 1) open(p - 1); now[p] -= 1; now[p + 1] += 10; taps.push(`open-${p}`); };
      for (const p of [2, 1, 0]) { if (now[p] < take[p]) open(p - 1); now[p] -= take[p]; taps.push(...n(take[p], `take-${p}`)); }
      return [...taps, ...type()];
    }
  }
}

describe("Grade 2 board: played", () => {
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
      if (reply.type === "pay" && reply.ways === 2) {
        expect(judge(reply, startOf(reply)).is).toBe("wrong");
        await wait(4500);
        waysToPay(reply)[1].forEach((v) => fireEvent.click(find(`money-${v}`)!));
        fireEvent.click(find("check")!);
      }
      expect(document.body.innerHTML).not.toMatch(/skills\.grade2|NaN|undefined/);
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
    const { container } = render(<>{q.art && <ArtView art={q.art} />}<ReplyBoard reply={q.reply} made={solutionOf(q.reply)} live solved={false} shaking={null} move={nothing} choose={nothing} /></>);
    expect(container.innerHTML, about(q)).not.toMatch(/skills\.|NaN|undefined/);
    for (const b of container.querySelectorAll("button")) expect(b.getAttribute("aria-label") || b.textContent, about(q)).toBeTruthy();
    cleanup();
  });
  expect(givenAs({ type: "pairs", name: "duck", n: 7 }, solutionOf({ type: "pairs", name: "duck", n: 7 }))).toBe("odd");
});
