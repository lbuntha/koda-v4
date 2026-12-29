import { act, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { describeActivitySmoke, describeSkillContract, describeSkillLocales, renderActivity } from "../kit/testing";
import { createFlights, createMixer, growing, placeAt } from "../kit/early";
import { skill } from ".";
import { KINDS, STORIES, TIMES, giveQuestion, ALIKE, COMPARED, PAINTS, PLATE_FOODS, SETS, SHAPES, SIZES, THINGS, placeQuestion, sortQuestion, tapQuestion, type Art, type EarlySetup } from "./internal/questions";
import { MORE_TAPS } from "./internal/moreTaps";
import { words } from "./internal/say";

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales("prek-math", { complete: ["km"], source: { dir: "src/skills/prek-math", helper: "tPre" } });

const rounds = [1, 2, 3] as const;
const taps = ["same", "different", "every", "same-colour", "colour", "shape", "alike", "where-table", "where", "size", "length", "height", "more", "same-number", "how-many", "hear-number", "show-number", "one-more", "pattern-colour", "pattern-shape", "pattern-size", "pattern-long", "kind", "story", ...Object.keys(MORE_TAPS)];
const many = (times: number, run: (mix: ReturnType<typeof createMixer>) => void) => { for (let i = 0; i < times; i += 1) run(createMixer()); };
const look = (art: Art) => JSON.stringify(art);

describe("mixed-up questions", () => {
  it.each(taps)("%s: never two right answers by accident, never more than four pictures", (mode) => {
    many(120, (mix) => {
      for (const pace of [-1, 0, 1] as const) for (const n of rounds) {
        const q = tapQuestion({ mode }, n, pace, mix);
        const right = q.choices.filter((c) => c.right);
        expect(q.choices.length).toBeGreaterThanOrEqual(2);
        expect(q.choices.length).toBeLessThanOrEqual(4);
        expect(right.length).toBeGreaterThanOrEqual(mode === "every" ? 2 : 1);
        if (mode !== "every") expect(right).toHaveLength(1);
        // Nothing marked wrong looks like something marked right.
        const looks = new Set(right.map((c) => look(c.art)));
        for (const c of q.choices) if (!c.right) expect(looks.has(look(c.art))).toBe(false);
      }
    });
  });
  it("starts with 2 choices, then 3, then 4, with a different word each time", () => {
    many(60, (mix) => {
      const asked = rounds.map((i) => tapQuestion({ mode: "same" }, i, 0, mix));
      expect(asked.map((q) => q.choices.length)).toEqual([2, 3, 4]);
      expect(new Set(asked.map((q) => q.expected)).size).toBe(3);
    });
  });
  it("puts the right one in every position", () => {
    const seen = new Set<number>();
    many(100, (mix) => seen.add(tapQuestion({ mode: "same" }, 3, 0, mix).choices.findIndex((c) => c.right)));
    expect(seen.size).toBe(4);
  });
  it("only the colour, or only the shape, gives the answer", () => {
    many(60, (mix) => {
      const colour = tapQuestion({ mode: "colour" }, 3, 0, mix).choices.map((c) => c.art).filter((a) => a.kind === "tile");
      expect(new Set(colour.map((a) => a.shape)).size).toBe(1);
      const q = tapQuestion({ mode: "same-colour" }, 3, 0, mix);
      const model = q.model!.art; const right = q.choices.find((c) => c.right)!.art;
      if (model.kind !== "tile" || right.kind !== "tile") throw new Error("tiles");
      expect(right.paint).toBe(model.paint);
      expect(right.shape).not.toBe(model.shape);
      expect(q.choices.some((c) => !c.right && c.art.kind === "tile" && c.art.shape === model.shape)).toBe(false);
    });
  });
  it.each(["shape", "three-shapes", "colour", "pairs", "size", "order", "kinds", "day", "numbers", "flat"])("sort %s: every box gets something", (mode) => {
    many(60, (mix) => { for (const n of rounds) {
      const q = sortQuestion({ mode }, n, 0, mix);
      expect(new Set(q.bins.map((b) => b.id)).size).toBe(q.bins.length);
      expect(new Set(q.pieces.map((p) => p.bin))).toEqual(new Set(q.bins.map((b) => b.id)));
      expect(q.pieces.length).toBeLessThanOrEqual(4);
    } });
  });
  it.each(["box", "table", "shelf", "beside"] as const)("place %s: both places in the first two questions", (mode) => {
    many(40, (mix) => { for (const first of [0, 1] as const) {
      const [a, b, c] = rounds.map((n) => placeQuestion({ mode, first }, n, 0, mix));
      expect([a.place, b.place]).toEqual(first ? [...SETS[mode].places].reverse() : [...SETS[mode].places]);
      expect(a.target).not.toBe(b.target);
      for (const q of [a, b, c]) { expect(q.things).toContain(q.target); expect(q.start).not.toBe(q.place); }
    } });
  });
  it.each(["size", "length", "height", "width", "holds"])("%s: the right one is really the biggest or smallest, and both are asked", (mode) => {
    const asked = new Set<string>();
    many(60, (mix) => { for (const pace of [-1, 0, 1] as const) for (const n of rounds) {
      const q = tapQuestion({ mode }, n, pace, mix);
      const sizeOf = (art: Art) => (art.kind === "sized" ? SIZES.indexOf(art.size) : NaN);
      const right = sizeOf(q.choices.find((c) => c.right)!.art);
      const big = q.line.key.endsWith("big");
      asked.add(q.line.key);
      for (const c of q.choices) if (!c.right) expect(big ? right - sizeOf(c.art) : sizeOf(c.art) - right).toBeGreaterThan(0);
      expect(q.choices.filter((c) => !c.right).map((c) => c.given)).not.toContain(q.expected);
    } });
    expect(asked.size).toBe(2);
  });
  it("more and fewer: the plates differ by 2 or more, and never hold more than 5", () => {
    many(100, (mix) => { for (const pace of [-1, 0, 1] as const) for (const n of rounds) {
      const q = tapQuestion({ mode: "more" }, n, pace, mix);
      const count = (right: boolean) => { const art = q.choices.find((c) => c.right === right)!.art; return art.kind === "plate" ? art.count : NaN; };
      const more = q.line.key === "more" ? count(true) - count(false) : count(false) - count(true);
      expect(more).toBeGreaterThanOrEqual(2);
      expect(Math.max(count(true), count(false))).toBeLessThanOrEqual(5);
    } });
  });
  it("counting: the digit is the number of things, and only numbers of the lesson are asked", () => {
    many(60, (mix) => { for (const n of rounds) {
      const q = tapQuestion({ mode: "how-many", numbers: [6, 10] }, n, 0, mix);
      const model = q.model!.art; const right = q.choices.find((c) => c.right)!.art;
      if (model.kind !== "group" || right.kind !== "number") throw new Error("group");
      expect(right.n).toBe(model.count);
      for (const c of q.choices) if (c.art.kind === "number") { expect(c.art.n).toBeGreaterThanOrEqual(6); expect(c.art.n).toBeLessThanOrEqual(10); }
      const one = tapQuestion({ mode: "one-more" }, n, 0, mix);
      const [from, to] = [one.model!.art, one.choices.find((c) => c.right)!.art];
      if (from.kind !== "plate" || to.kind !== "plate") throw new Error("plate");
      expect(to.count - from.count).toBe(one.line.key === "oneMore" ? 1 : -1);
      const give = giveQuestion({ numbers: [2, 5] }, n, 0, mix);
      expect(give.ready).toBeGreaterThan(give.n);
      expect(give.n).toBeGreaterThanOrEqual(2);
      expect(give.n).toBeLessThanOrEqual(5);
    } });
  });
  it("patterns: the answer really carries the row on, and is not always the same place", () => {
    const lengths = new Set<number>();
    many(80, (mix) => { for (const mode of ["pattern-colour", "pattern-shape", "pattern-size", "pattern-long"]) {
      const q = tapQuestion({ mode }, 3, 0, mix);
      const row = q.model!.art;
      if (row.kind !== "row") throw new Error("row");
      const all = [...row.items, q.choices.find((c) => c.right)!.art].map(look);
      const beat = mode === "pattern-long" ? 3 : 2;
      if (beat === 2) lengths.add(row.items.length);
      all.forEach((art, i) => { if (i >= beat) expect(art).toBe(all[i - beat]); });
      expect(new Set(all).size).toBeGreaterThan(1);
    } });
    expect(lengths.size).toBe(2);
  });
  it("part 2: the answer is really the answer", () => {
    many(150, (mix) => { for (const n of rounds) {
      const ask = (mode: string, numbers?: [number, number]) => { const q = tapQuestion({ mode, numbers }, n, 0, mix); return { q, model: q.model?.art, right: q.choices.find((c) => c.right)!.art }; };
      for (const numbers of [[2, 5], [6, 10]] as [number, number][]) for (const mode of ["together", "take-away", "tale"]) {
        const { model, right } = ask(mode, numbers);
        if (model?.kind !== "sum" || right.kind !== "number") throw new Error(mode);
        expect(right.n).toBe(model.start + model.change);
        expect(Math.min(model.start, Math.abs(model.change), right.n)).toBeGreaterThanOrEqual(1);
        expect(Math.max(model.start, right.n)).toBeLessThanOrEqual(mode === "tale" ? 5 : numbers[1]);
      }
      const next = ask("next-number", [1, 10]);
      if (next.model?.kind !== "row" || next.right.kind !== "number") throw new Error("row");
      expect(next.model.items.map((a) => a.kind === "number" && a.n)).toEqual([3, 2, 1].map((d) => (next.right as { n: number }).n - d));
      expect(next.right.n).toBeLessThanOrEqual(10);
      const line = ask("ordinal");
      if (line.model?.kind !== "friends" || line.right.kind !== "thing") throw new Error("friends");
      expect(line.model.items.indexOf(line.right.thing) + 1).toBe(Number(line.q.line.key.split(".")[1]));
      const each = ask("enough");
      if (each.model?.kind !== "friends" || each.right.kind !== "plate") throw new Error("plate");
      expect(each.right.count).toBe(each.model.items.length);
      const two = ask("bigger", [1, 10]);
      const other = two.q.choices.find((c) => !c.right)!.art;
      if (two.right.kind !== "dots" || other.kind !== "dots") throw new Error("dots");
      expect(two.right.n > other.n).toBe(two.q.line.key === "biggerNumber");
      const see = ask("heavy");
      if (see.model?.kind !== "seesaw" || see.right.kind !== "thing") throw new Error("seesaw");
      expect(see.right.thing).toBe(see.q.line.key === "heavier" ? see.model.down : see.model.up);
      const side = ask("left-right").q;
      expect(side.choices.map((c) => c.label.key)).toEqual(["side.leftName", "side.middleName", "side.rightName"]);
      expect(side.choices.find((c) => c.right)!.label.key).toBe(`${side.line.key}Name`);
    } });
  });
  it("in order: one of each size, small to big or big to small", () => {
    many(40, (mix) => {
      const q = sortQuestion({ mode: "order" }, 3, 1, mix);
      expect(q.pieces.map((p) => p.bin).sort()).toEqual(["big", "middle", "small"]);
      expect(q.bins.map((b) => b.id)).toEqual(q.line.key === "sort.up" ? [...SIZES] : [...SIZES].reverse());
    });
  });
  it("grows, stays small for a child finding it hard, and never passes the lesson", () => {
    expect([1, 2, 3, 4].map((i) => growing([2, 3], i))).toEqual([2, 3, 3, 3]);
    expect(growing([2, 4], 3, -1)).toBe(2);
    expect(growing([2, 4], 1, 1)).toBe(4);
  });
});

it("every sentence any lesson can say is on the recording list", () => {
  const listed = new Set(skill.voiceLines!("en").map((l) => l.text));
  for (const lesson of skill.lessons) {
    const setup = (lesson.params as { question: EarlySetup }).question;
    many(40, (mix) => { for (const n of [1, 2, 3, 4, 5]) {
      const kind = lesson.activity.split("/")[1];
      const q = kind === "tap" ? tapQuestion(setup, n, 0, mix) : kind === "sort" ? sortQuestion(setup, n, 0, mix) : kind === "give" ? giveQuestion(setup, n, 0, mix) : placeQuestion(setup, n, 0, mix);
      expect(listed, lesson.id).toContain(words(q.line));
      if ("pieces" in q) for (const p of q.pieces) expect(listed, lesson.id).toContain(words(p.label));
    } });
  }
});

it("every lesson opens, in both languages", async () => {
  for (const lesson of skill.lessons) {
    const h = renderActivity(skill.activities[lesson.activity.split("/")[1]], { params: lesson.params as Record<string, unknown> });
    expect(h.text(), lesson.id).not.toMatch(/skills\.|\{\w+\}/);
    h.unmount();
  }
});

it("lists every sentence Koda can say, in English and Khmer", () => {
  for (const lang of ["en", "km"]) {
    const lines = skill.voiceLines!(lang);
    expect(new Set(lines.map((l) => l.text)).size).toBe(lines.length);
    for (const { text } of lines) {
      expect(text).not.toMatch(/skills\.|undefined|\{\w+\}/);
      if (lang === "km") expect(text).toMatch(/^[ក-៿​\s!?]+$/);
      else expect(text.split(" ").length, text).toBeLessThanOrEqual(9);
    }
  }
});

const alone = { features: { koda_first: false }, settings: { praiseMs: 0 } };
const said = (h: ReturnType<typeof renderActivity>) => h.koda.calls.filter((c) => c.name === "speech.say").map((c) => String(c.args[0]));
const later = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const target = (h: ReturnType<typeof renderActivity>) => said(h).at(-1)!.match(/(?:same|the) (\w+)(?:\.| in| out)/)![1];

describe("playing", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it("Koda does one first, then hands over; none of it is scored", async () => {
    const h = renderActivity(skill.activities.tap);
    expect(h.text()).toContain("Watch me.");
    await later(700);
    expect(h.screen.getByTestId("early-hand")).toBeTruthy();
    await later(4000);
    expect(said(h)).toContain("Your turn!");
    expect(h.text()).not.toContain("Watch me.");
    expect(said(h).at(-1)).toMatch(/^Find the same \w+\.$/);
    expect(h.koda.count("learning.answered")).toBe(0);
  });

  it("a tap skips Koda's turn", async () => {
    const h = renderActivity(skill.activities.place);
    fireEvent.click(h.screen.getByRole("button", { name: "Watch me." }));
    await later(10);
    expect(said(h).at(-1)).toMatch(/box\.$/);
    await later(6000);
    expect(said(h)).not.toContain("Your turn!");
  });

  it("a wrong tap shows no card: Koda says it again and shows the right one", async () => {
    const h = renderActivity(skill.activities.tap, alone);
    await later(0);
    const right = target(h);
    const wrong = h.buttons().find((b) => ["ball", "cup", "car", "hat", "book", "apple", "mango", "dog", "cat", "fish", "bird", "flower"].includes(b) && b !== right)!;
    fireEvent.click(h.screen.getByRole("button", { name: wrong }));
    expect(h.screen.queryByRole("button", { name: /try again/i })).toBeNull();
    await later(750);
    expect(h.screen.getByTestId("early-hand")).toBeTruthy();
    expect(said(h).at(-1)).toBe(`Find the same ${right}.`);
    fireEvent.click(h.screen.getByRole("button", { name: right }));
    expect(said(h)).toContain("Yes! You found it!");
    await later(800);
    expect(h.koda.calls.filter((c) => c.name === "learning.answered").map((c) => (c.args[0] as { correct: boolean }).correct)).toEqual([false, true]);
  });

  it("says it again when nothing happens, then shows the move", async () => {
    const h = renderActivity(skill.activities.tap, { ...alone, settings: { praiseMs: 0, coachIdleSeconds: 8 } });
    await later(0);
    const before = said(h).length;
    await later(8100);
    expect(said(h).length).toBe(before + 1);
    expect(h.screen.queryByTestId("early-hand")).toBeNull();
    await later(8100);
    expect(h.screen.getByTestId("early-hand")).toBeTruthy();
  });

  it("finishes a whole round of tapping things in and out", async () => {
    const h = renderActivity(skill.activities.place, alone);
    for (let n = 1; n <= 3; n += 1) {
      await later(10);
      const line = said(h).at(-1)!;
      fireEvent.click(h.screen.getByRole("button", { name: target(h) }));
      fireEvent.click(h.screen.getByRole("button", { name: line.startsWith("Put") ? "In the box" : "Out of the box" }));
      await later(800);
    }
    expect(h.results).toEqual([expect.objectContaining({ stars: 3 })]);
    // With Koda's own turn or without, the child gets one of each before anything repeats.
    const asked = said(h).filter((line) => line.endsWith("the box.") || line.endsWith("of the box."));
    expect(new Set(asked.slice(0, 2).map((line) => line.startsWith("Put"))).size).toBe(2);
  });

  it("finishes a whole round of sorting, shape by shape", async () => {
    const h = renderActivity(skill.activities.sort, alone);
    for (let n = 1; n <= 3; n += 1) for (let p = 0; p <= n; p += 1) {
      await later(10);
      const shape = h.buttons().find((b) => b === "Circle" || b === "Square")!;
      fireEvent.click(h.screen.getByRole("button", { name: `${shape} box` }));
      await later(800);
    }
    expect(h.results).toEqual([expect.objectContaining({ stars: 3 })]);
  });

  it("helps with the shape that was wrong, then lets the child do the next one", async () => {
    const h = renderActivity(skill.activities.sort, alone);
    await later(10);
    const shape = h.buttons().find((b) => b === "Circle" || b === "Square")!;
    fireEvent.click(h.screen.getByRole("button", { name: `${shape === "Circle" ? "Square" : "Circle"} box` }));
    await later(750);
    expect(h.screen.getByTestId("early-hand")).toBeTruthy();
    fireEvent.click(h.screen.getByRole("button", { name: `${shape} box` }));
    await later(50);
    expect(h.screen.queryByTestId("early-hand")).toBeNull();
  });

  it("finding every one: one tap is not the end, and a found one stays found", async () => {
    const h = renderActivity(skill.activities.tap, { ...alone, params: { mode: "every" } });
    await later(10);
    const thing = said(h).at(-1)!.match(/every (\w+)\./)![1];
    const [one, two] = h.screen.getAllByRole("button", { name: thing });
    fireEvent.click(one);
    await later(800);
    expect(h.koda.count("learning.answered")).toBe(0);
    expect((one as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(two);
    await later(800);
    expect(h.koda.count("learning.answered")).toBe(1);
  });

  it("counting out: stopping at the wrong number is a miss, then the right number finishes it", async () => {
    const h = renderActivity(skill.activities.give, { ...alone, params: { numbers: [3, 3] } });
    await later(10);
    expect(said(h).at(-1)).toMatch(/^Put three \w+ on the plate\.$/);
    const food = () => h.buttons().filter((b) => ["apple", "mango", "egg"].includes(b));
    expect(food()).toHaveLength(5);
    const add = () => fireEvent.click(h.screen.getAllByRole("button", { name: food()[0] }).at(-1)!);
    expect((h.screen.getByRole("button", { name: "Done" }) as HTMLButtonElement).disabled).toBe(true);
    add(); add();
    expect(said(h).slice(-2)).toEqual(["one", "two"]);
    fireEvent.click(h.screen.getByRole("button", { name: "Done" }));
    await later(750);
    expect(h.screen.getByTestId("early-hand")).toBeTruthy();
    add();
    fireEvent.click(h.screen.getByRole("button", { name: "Done" }));
    await later(800);
    expect(h.koda.calls.filter((c) => c.name === "learning.answered").map((c) => (c.args[0] as { correct: boolean }).correct)).toEqual([false, true]);
  });

  it("the right thing in the wrong place is a miss", async () => {
    const h = renderActivity(skill.activities.place, { ...alone, params: { mode: "table" } });
    await later(10);
    const line = said(h).at(-1)!;
    fireEvent.click(h.screen.getByRole("button", { name: line.match(/the (\w+) /)![1] }));
    fireEvent.click(h.screen.getByRole("button", { name: line.includes("under") ? "On the table" : "Under the table" }));
    await later(10);
    expect((h.koda.calls.find((c) => c.name === "learning.answered")!.args[0] as { correct: boolean }).correct).toBe(false);
  });

  it("asks aloud but never helps in practice", async () => {
    const h = renderActivity(skill.activities.tap, { params: { practice: true } });
    await later(10);
    expect(said(h)).toHaveLength(1);
    await later(40000);
    expect(said(h)).toHaveLength(1);
    expect(h.screen.queryByTestId("early-hand")).toBeNull();
  });
});

it("a drop close to a place counts, one far away does not", () => {
  document.body.innerHTML = '<div data-drop="in"></div>';
  (document.body.firstElementChild as HTMLElement).getBoundingClientRect = () => ({ left: 100, right: 200, top: 100, bottom: 200 }) as DOMRect;
  expect(placeAt(document, 150, 150)).toBe("in");
  expect(placeAt(document, 220, 220)).toBe("in");
  expect(placeAt(document, 300, 300)).toBeNull();
});

it("a picture glides from where it was let go, but never from an old spot", () => {
  let now = 0;
  const flights = createFlights(() => now);
  flights.note("ball", 10, 20);
  expect(flights.take("ball")).toEqual({ x: 10, y: 20 });
  expect(flights.take("ball")).toBeNull();
  flights.note("ball", 10, 20);
  now = 1000;
  expect(flights.take("ball")).toBeNull();
});

it("has a picture for every thing it can name", () => {
  const drawn = Object.keys(import.meta.glob("./pictures/*.webp")).map((path) => path.split("/").pop()!.replace(/^prek-|\.webp$/g, ""));
  expect(drawn).toEqual(expect.arrayContaining([...THINGS.map((t) => t.id), ...STORIES.flat(), ...Object.values(TIMES).flat(), ...Object.values(KINDS).flat(), ...rounds.map((n) => `number-${n + 7}`), ...PLATE_FOODS, ...[...COMPARED.length, ...COMPARED.height].flatMap((t) => SIZES.map((s) => `${t}-${s}`)), "box-back", "box-front", "table", "shelf", ...Object.values(ALIKE), ...PAINTS.map((p) => `bin-${p}`), ...SHAPES.flatMap((s) => [`hole-${s}`, ...PAINTS.map((p) => `${s}-${p}`)])]));
});
