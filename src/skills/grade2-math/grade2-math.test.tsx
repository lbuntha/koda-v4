import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import course from "../../curriculum/course.json";
import { PreferencesAPI } from "../../lib/preferences";
import { describeActivitySmoke, describeSkillContract, describeSkillLocales, renderActivity } from "../kit/testing";
import { skill } from ".";
import en from "./locales/en.json";
import {
  addQuestion, boxesOf, bundle, demoBoard, demoQuestion, jump, judge, lessonQuestion, looseOnes, MODES, pick, place, ready, rubOut, setupOf, startOf, typeDigit,
  type AddQuestion, type Mode, type Params, type Work,
} from "./internal/add";
import { askFor, voiceLines } from "./internal/lines";
import { addSheet } from "./internal/sheet";
import { CHALLENGES, DELAYED, EXAMPLE, EXCHANGE, keyOf, onesIn, PAPER, POOLS, total, type Sum } from "./internal/sums";

describeSkillContract(skill);
describeActivitySmoke(skill);
describeSkillLocales("grade2-math", { complete: ["km"], source: { dir: "src/skills/grade2-math", helper: "tx" } });

const digits = (work: Work, box: Work["box"], text: string) => [...text].reduce(typeDigit, { ...work, box, boxes: { ...work.boxes, [box]: "" } });
const about = (mode: Mode, a: number, b: number, more: Partial<AddQuestion> = {}): AddQuestion => ({ ...lessonQuestion(mode, 1), a, b, fix: false, ...more });
/** Do the question properly. */
function finish(q: AddQuestion): Work {
  const sum = String(q.a + q.b);
  let work = startOf(q);
  if (q.mode === "record") return { ...work, boxes: { "sum-ones": sum[1], "sum-tens": sum[0], "carry-tens": "1" } };
  if (q.mode === "check") return { ...digits(work, "left", String(q.claim! - q.b)), agrees: q.claim === q.a + q.b };
  if (q.mode === "exchange" && !work.pieces.some((p) => p.side === "new")) work = bundle(work)!;
  for (const p of work.pieces) work = place(work, p.id, p.kind) ?? work;
  return digits(work, "total", sum);
}

describe("two-digit addition: the sums", () => {
  it("keeps each sum in one lesson, whichever way round", () => {
    const { fives, jumps, ...rest } = POOLS;
    const lists: (readonly Sum[])[] = [EXCHANGE.flat(), PAPER, DELAYED, CHALLENGES, Object.values(EXAMPLE), fives, jumps, ...Object.values(rest)];
    const homes = new Map<string, number>();
    lists.forEach((sums, home) => sums.forEach((sum) => {
      expect(homes.get(keyOf(sum)) ?? home, keyOf(sum)).toBe(home);
      homes.set(keyOf(sum), home);
    }));
    for (const [name, sums] of Object.entries(POOLS)) expect(sums.length, name).toBeGreaterThan(10);
  });

  it("asks sums that fit their lesson", () => {
    for (const sum of [...POOLS.exchange, ...POOLS.record, ...POOLS.mental, ...EXCHANGE.flat(), ...PAPER, ...CHALLENGES]) {
      expect(onesIn(sum)).toBeGreaterThanOrEqual(10);
      expect(total(sum)).toBeLessThanOrEqual(98);
    }
    for (const sum of [...POOLS.combine, ...POOLS.check]) expect(onesIn(sum)).toBeLessThan(10);
    for (const sum of POOLS.fives) expect(total(sum) <= 50 && total(sum) % 5 === 0).toBe(true);
    for (const sum of EXCHANGE[1]) expect(onesIn(sum)).toBe(10);
  });
});

describe("two-digit addition: the questions", () => {
  it("can be answered, and is never right before the child has done anything", () => {
    for (const mode of MODES) for (let i = 0; i < 200; i += 1) {
      const q = lessonQuestion(mode, (i % 5) + 1, ([-1, 0, 1] as const)[i % 3]);
      const at = `${mode} ${q.a}+${q.b} ${q.claim ?? ""}`;
      expect(judge(q, startOf(q)).is, at).not.toBe("right");
      expect(ready(q, finish(q)), at).toBe(true);
      expect(judge(q, finish(q)), at).toEqual({ is: "right" });
    }
  });

  it("never repeats a sum in a round", () => {
    for (const mode of MODES) for (let round = 0; round < 30; round += 1) {
      const asked = [1, 2, 3, 4, 5].map((i) => lessonQuestion(mode, i)).map((q) => keyOf([q.a, q.b]));
      expect(new Set(asked).size, mode).toBe(5);
      expect(asked).not.toContain(keyOf(EXAMPLE[mode]));
    }
  });

  it("gives Koda's mistake only to a child who is doing well", () => {
    for (const mode of ["combine", "exchange", "record"] as const) {
      expect(lessonQuestion(mode, 3, 0).fix).toBe(true);
      expect(lessonQuestion(mode, 3, -1).fix).toBe(false);
    }
  });

  it("checks sums without opening a ten, and is not always right or always wrong", () => {
    for (let i = 0; i < 200; i += 1) {
      const q = lessonQuestion("check", (i % 5) + 1);
      expect(q.claim! % 10).toBeGreaterThanOrEqual(q.b % 10);
      if (i % 5 === 0) expect(q.claim).toBe(q.a + q.b);
      if (i % 5 === 1) expect(q.claim).not.toBe(q.a + q.b);
    }
  });

  it("mixes every core lesson in practice, with the challenge last, and gives a race the same questions", () => {
    const practice = skill.lessons.find((l) => l.id === "m07-practice")!.params as Params;
    const asked = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => addQuestion(practice, i));
    expect(asked.map((q) => q.mode)).toEqual(["combine", "exchange", "record", "mental", "combine", "exchange", "record", "exchange"]);
    expect(CHALLENGES.map(keyOf)).toContain(keyOf([asked[7].a, asked[7].b]));
    expect(new Set(asked.map((q) => keyOf([q.a, q.b]))).size).toBe(8);
    expect(asked.every((q) => !q.fix && !q.hop && !q.drawn)).toBe(true);
    const raced = () => [1, 2, 3, 4, 5].map((i) => addQuestion({ mode: "record", seed: "room" }, i)).map((q) => `${q.a}+${q.b}`);
    expect(raced()).toEqual(raced());
  });

  it("files practice apart, so a mix never masters or reschedules a lesson", () => {
    const keys = skill.lessons.map((l) => l.conceptKey);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("is on the path once, practice in a unit of its own, five questions a lesson and eight in practice", () => {
    const refs = course.units.map((u) => u.lessons.filter((id) => id.startsWith("grade2-math/"))).filter((l) => l.length);
    expect(refs.map((l) => l.length)).toEqual([6, 1]);
    expect(refs.flat()).toEqual(skill.lessons.map((l) => `grade2-math/${l.id}`));
    for (const l of skill.lessons) expect(setupOf(l.params as Params).questionsPerRound, l.id).toBe(l.id === "m07-practice" ? 8 : 5);
  });
});

describe("two-digit addition: the mat", () => {
  const q = about("exchange", 47, 38);
  it("trades exactly ten ones, and loses none", () => {
    const work = bundle(startOf(q))!;
    expect(looseOnes(work)).toHaveLength(5);
    expect(work.pieces.find((p) => p.side === "new")!.units).toHaveLength(10);
    expect(bundle(work)).toBeNull();
    expect(bundle(startOf(about("exchange", 23, 14)))).toBeNull();
  });
  it("asks for the new ten, without calling a right total wrong", () => {
    const start = startOf(q), traded = bundle(start)!;
    expect(judge(q, digits(start, "total", "85"))).toEqual({ is: "almost", tip: "show" });
    expect(judge(q, digits(start, "total", "75"))).toEqual({ is: "wrong", tip: "loose" });
    expect(judge(q, digits(traded, "total", "85"))).toEqual({ is: "almost", tip: "where" });
    expect(judge(q, digits(place(traded, "new-tens", "ones")!, "total", "85"))).toEqual({ is: "wrong", tip: "place" });
    expect(judge(q, digits(place(traded, "new-tens", "tens")!, "total", "58"))).toEqual({ is: "wrong", tip: "digit" });
  });
  it("picks a pile up, puts it down, and may put it in the wrong column", () => {
    const c = about("combine", 32, 45);
    const start = startOf(c);
    expect(pick(pick(start, "a-tens"), "a-tens").picked).toBeNull();
    expect(place(start, null, "tens")).toBeNull();
    let work = start;
    for (const p of start.pieces) work = place(work, p.id, "tens")!;
    expect(judge(c, digits(work, "total", "77"))).toEqual({ is: "wrong", tip: "mixed" });
    expect(judge(c, digits(start, "total", "77"))).toEqual({ is: "almost", tip: "waiting" });
  });
  it("wants the new ten in the column sum, over the tens", () => {
    const r = about("record", 28, 35);
    const sum = { "sum-ones": "3", "sum-tens": "6" };
    expect(judge(r, { ...startOf(r), boxes: sum })).toEqual({ is: "almost", tip: "carry" });
    expect(judge(r, { ...startOf(r), boxes: { ...sum, "sum-tens": "5" } })).toEqual({ is: "wrong", tip: "carry" });
    expect(judge(r, { ...startOf(r), boxes: { ...sum, "carry-ones": "1" } })).toEqual({ is: "wrong", tip: "carryPlace" });
  });
  it("writes over a full box, rubs out, and stays on the line", () => {
    const start = startOf(q);
    expect(digits(start, "total", "853").boxes.total).toBe("3");
    expect(rubOut(start)).toBeNull();
    const j = about("jumps", 34, 20, { hop: 10 });
    let work: Work | null = startOf(j), hops = 0;
    while ((work = jump(j, work))) hops += 1;
    expect(hops).toBe(4);
  });
  it("shows an example that ends right", () => {
    for (const mode of MODES) {
      const d = demoQuestion(mode);
      expect(judge(d, demoBoard(d, true)), mode).toEqual({ is: "right" });
      expect(judge(d, demoBoard(d, false)).is, mode).not.toBe("right");
      expect(boxesOf(d)).toContain(demoBoard(d, true).box);
    }
  });
});

it("lists every sentence for recording, and prints every kind of question", () => {
  const lines = new Set(voiceLines("en").map((l) => l.text));
  for (const mode of MODES) for (let i = 1; i <= 5; i += 1) {
    expect(lines).toContain(askFor(lessonQuestion(mode, i)));
    const paper = addSheet.build({ mode }, i, new Set(), { current: null }) as AddQuestion;
    expect(addSheet.printed!(paper)!.answer).toMatch(/\d/);
  }
  for (const l of voiceLines("km")) expect(l.text).toMatch(/[ក-៿]/);
});

describe("two-digit addition: played", () => {
  beforeEach(() => { vi.useFakeTimers(); PreferencesAPI.reset(); });
  afterEach(() => { cleanup(); vi.useRealTimers(); });
  const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const tap = (name: string) => fireEvent.click(document.querySelector(`[data-early="${name}"]`)!);
  const type = (n: number) => [...String(n)].forEach((d) => tap(`key-${d}`));
  const numbers = () => (document.querySelector(".shrink-0.flex-col")!.textContent!.match(/\d+/g) ?? []).map(Number);

  async function exchange() {
    const [a, b] = numbers();
    if (document.querySelector('[data-early="bundle"]')) tap("bundle");
    tap("new-tens");
    fireEvent.click(screen.getByRole("button", { name: "Put it in: Tens" }));
    type(a + b);
    tap("check");
    await wait(4000);
  }

  it("ends after four questions when the first three are clean, and says four", async () => {
    const { results } = renderActivity(skill.activities.add, { params: { mode: "exchange" }, features: { koda_first: false, audio_speech: false } });
    for (let i = 0; i < 4; i += 1) {
      await exchange();
      const next = screen.queryByRole("button", { name: /next|finish|continue/i });
      if (next) fireEvent.click(next);
      await wait(1500);
    }
    expect(results).toEqual([expect.objectContaining({ stars: 3, accuracy: 1 })]);
  });

  it("tells a child who has the total but not the ten to show it", async () => {
    renderActivity(skill.activities.add, { params: { mode: "exchange" }, features: { koda_first: false, audio_speech: false } });
    const [a, b] = numbers();
    type(a + b);
    tap("check");
    expect(screen.getByText(en.tip.show)).toBeTruthy();
  });
});
