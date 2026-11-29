import { describe, expect, it } from "vitest";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { skill } from ".";
import { plain, stepLabel } from "./internal/format";
import { buildQuestion, forwardCheck, reverseHints, type ReverseQuestion, type ReverseSetup } from "./internal/questions";
import { apply } from "./internal/chain";

/*
 * Each mode driven the way a child drives it: tap Turn it around, type on the
 * pad, tap OK, tap Check. Questions are rebuilt from the same seed so the test
 * knows the answer — and the answer is then checked against the round's log.
 */

type Region = "US" | "GB" | "KH" | "INTL";

const lessonSetup = (id: string): ReverseSetup => (skill.lessons.find((l) => l.id === id)!.params as { question: ReverseSetup }).question;
const activityOf = (id: string) => skill.activities[skill.lessons.find((l) => l.id === id)!.activity.split("/")[1]];

function open(id: string, opts: { seed?: string; region?: Region; questions?: number; features?: Record<string, boolean>; praiseMs?: number } = {}) {
  const base = lessonSetup(id);
  const question: ReverseSetup = {
    ...base,
    seed: opts.seed ?? id,
    ...(opts.questions ? { questionsPerRound: opts.questions } : {}),
  };
  const h = renderActivity(activityOf(id), { params: { question }, settings: { praiseMs: opts.praiseMs ?? 0 }, region: opts.region, features: opts.features });
  const seen = new Set<string>();
  const asked: ReverseQuestion[] = [];
  /** Question n as the round built it: same seed, same seen set, same order. */
  const q = (n: number): ReverseQuestion => {
    while (asked.length < n) asked.push(buildQuestion(question, asked.length + 1, "x", opts.region ?? "INTL", seen));
    return asked[n - 1];
  };
  return { h, q };
}

/** Type a value the way it shows: digits, a point; a time's colon comes by itself. */
async function typeValue(h: ActivityHarness, text: string) {
  for (const ch of text.replace(/[,:]/g, "")) {
    await h.press(ch === "." ? "Decimal point" : `Type ${ch}`);
  }
}

/** Fill every row with these values, moving on with OK. */
async function fillRows(h: ActivityHarness, q: ReverseQuestion, values: number[]) {
  for (let i = 0; i < values.length; i += 1) {
    await typeValue(h, plain(values[i], q.display));
    if (i < values.length - 1) await h.press("Next box");
  }
}

/** Answer any question correctly, whatever its mode. */
async function answer(h: ActivityHarness, q: ReverseQuestion, practising = false) {
  switch (q.mode) {
    case "pick-undo":
    case "find-rule":
    case "check":
      await h.press(q.choices![q.answer!].spoken);
      break;
    case "undo-order":
      for (const i of q.order!) await h.press(q.choices![i].spoken);
      await h.press("Check");
      break;
    default:
      if (q.setupStage === "build") for (const i of q.order!) await h.press(q.choices![i].spoken);
      if (q.setupStage === "pick-equation") await h.press(q.choices![q.answer!].label);
      if (q.mode !== "forward" && !practising) await h.press(/turn it around/i);
      await fillRows(h, q, q.rows);
      await h.press("Check");
  }
  await h.settle();
}

const answered = (h: ActivityHarness) => h.koda.only("learning.answered");

describe("the number machine, undoing", () => {
  it("hides the rows until the machine is turned around, then scores a right answer once", async () => {
    const { h, q } = open("two-boxes", { praiseMs: 60000 });
    expect(h.buttons()).not.toContain("Check");
    await h.press(/turn it around/i);
    await fillRows(h, q(1), q(1).rows);
    await h.press("Check");
    expect(h.text()).toMatch(/Check it forward/);
    expect(answered(h)).toHaveLength(1);
    expect(JSON.stringify(answered(h)[0].args)).toContain(q(1).expected!);
    h.unmount();
  });

  it("names doing the step again, keeps the question, and takes the fix", async () => {
    const { h, q } = open("undo-a-plus");
    const question = q(1);
    const s = question.chain.steps[0];
    await h.press(/turn it around/i);
    await typeValue(h, plain(apply(question.chain.output, s), question.display)); // 17 + 3 for "undo + 3"
    await h.press("Check");
    expect(answered(h)).toHaveLength(1);
    expect(JSON.stringify(answered(h)[0].args)).toContain("reversed");
    expect(h.text()).toMatch(/do the opposite/);
    await h.press("Try again");
    await h.press("Delete");
    await h.press("Delete");
    await h.press("Delete");
    await typeValue(h, plain(question.rows[0], question.display));
    await h.press("Check");
    await h.settle();
    expect(answered(h)).toHaveLength(2);
    h.unmount();
  });

  it("finishes a whole round", async () => {
    const { h, q } = open("undo-to-twenty", { questions: 3 });
    for (let i = 1; i <= 3; i += 1) await answer(h, q(i));
    expect(h.results).toHaveLength(1);
    expect(h.koda.count("learning.answered")).toBe(3);
    h.unmount();
  });

  it("refuses a leading zero and an empty Check, which are not answers", async () => {
    const { h } = open("undo-a-plus");
    await h.press(/turn it around/i);
    await h.press("Type 0");
    await h.press("Type 5");
    expect(h.screen.getByRole("button", { name: /^The start, 0$/ })).toBeTruthy();
    expect(h.screen.getByRole("button", { name: "Check" })).toHaveProperty("disabled", false);
    await h.press("Delete");
    expect(h.screen.getByRole("button", { name: "Check" })).toHaveProperty("disabled", true);
    expect(answered(h)).toHaveLength(0);
    h.unmount();
  });
});

describe("every other mode", () => {
  it.each([
    ["what-comes-out"], ["which-undoes-it"], ["last-box-first"], ["find-the-rule"], ["is-it-right"],
    ["think-of-a-number"], ["machine-to-x"], ["brackets-first"], ["first-backwards-story"],
    ["three-cards-in-order"], ["two-step-rule"], ["fraction-left"], ["doubling-days"], ["decimal-machine"],
  ])("%s: a right answer is scored right", async (id) => {
    const { h, q } = open(id, { questions: 2 });
    await answer(h, q(1));
    const log = answered(h);
    expect(log, id).toHaveLength(1);
    expect(JSON.stringify(log[0].args), id).toContain('"correct":true');
    h.unmount();
  });

  it("writes the forward check in plain numbers, with no currency inside the sum", () => {
    const q = buildQuestion(lessonSetup("pocket-money"), 1, "sum", "KH");
    expect(forwardCheck(q.chain, q.display)).not.toMatch(/៛|riel|\$/);
  });

  it("money stories take riel in Cambodia and dollars elsewhere", async () => {
    for (const region of ["KH", "US"] as const) {
      const { h, q } = open("pocket-money", { region, questions: 2 });
      expect(h.text()).toMatch(region === "KH" ? /riel/ : /\$/);
      await answer(h, q(1));
      expect(JSON.stringify(answered(h)[0].args)).toContain('"correct":true');
      h.unmount();
    }
  });

  it("time stories are typed as a clock and judged without am or pm", async () => {
    const { h, q } = open("when-did-she-leave", { questions: 2 });
    await answer(h, q(1));
    expect(JSON.stringify(answered(h)[0].args)).toContain('"correct":true');
    h.unmount();
  });

  it("think: a wrong card is refused with a reason and is not an answer", async () => {
    const { h, q } = open("think-harder", { questions: 2 });
    const question = q(1);
    const wrong = question.choices!.findIndex((_, i) => i !== question.order![0]);
    await h.press(question.choices![wrong].spoken);
    expect(h.text()).toMatch(/What happens first/);
    expect(answered(h)).toHaveLength(0);
    await answer(h, question);
    expect(JSON.stringify(answered(h)[0].args)).toContain('"correct":true');
    h.unmount();
  });

  it("story to equation: a wrong equation is refused, the right one unlocks the machine", async () => {
    const { h, q } = open("story-to-equation", { questions: 2 });
    const question = q(1);
    const wrong = question.choices!.findIndex((_, i) => i !== question.answer);
    await h.press(question.choices![wrong].label);
    expect(h.text()).toMatch(/Read the story again/);
    expect(answered(h)).toHaveLength(0);
    await answer(h, question);
    expect(JSON.stringify(answered(h)[0].args)).toContain('"correct":true');
    h.unmount();
  });

  it("undo order: the wrong order is marked wrong and the cards come back", async () => {
    const { h, q } = open("last-box-first", { questions: 2 });
    const question = q(1);
    for (const i of [...question.order!].reverse()) await h.press(question.choices![i].spoken);
    await h.press("Check");
    expect(JSON.stringify(answered(h)[0].args)).toContain('"correct":false');
    await h.press("Try again");
    for (const i of question.order!) await h.press(question.choices![i].spoken);
    await h.press("Check");
    expect(answered(h)).toHaveLength(2);
    h.unmount();
  });
});

describe("never showing the answer", () => {
  it.each([["is-it-right"], ["check-by-putting-back"], ["two-boxes"], ["think-of-a-number"], ["machine-to-x"], ["first-backwards-story"]])(
    "%s: the start is not on screen before it is answered",
    async (id) => {
      const { h, q } = open(id, { questions: 2 });
      const start = plain(q(1).chain.start, q(1).display);
      const machine = h.screen.getByRole("img", { name: /machine|turned around/i });
      const boxes = [...machine.querySelectorAll("span")].filter((el) => el.children.length === 0).map((el) => el.textContent?.trim());
      expect(boxes, id).not.toContain(start);
      h.unmount();
    },
  );
});

describe("hints", () => {
  it("point at the row the child is on and never give its number", () => {
    const q = buildQuestion(lessonSetup("times-then-plus"), 1, "hints");
    const last = q.chain.steps[q.chain.steps.length - 1];
    const first = reverseHints(q, 0, q.chain.output);
    expect(first[0]).toContain(plain(q.chain.output, q.display));
    expect(first[1]).toContain(stepLabel(last, q.display));
    for (const rung of first) expect(rung).not.toMatch(new RegExp(`\\b${q.rows[0]}\\b`));
    const second = reverseHints(q, 1, q.rows[0]);
    expect(second[2]).toContain(plain(q.rows[0], q.display));
  });

  it("are offered in teaching and not in practice", async () => {
    const teach = open("two-boxes");
    expect(teach.h.buttons().some((b) => /hint/i.test(b))).toBe(true);
    teach.h.unmount();
    const practice = open("practice-grade-2");
    expect(practice.h.buttons().some((b) => /hint/i.test(b))).toBe(false);
    practice.h.unmount();
  });
});

describe("practice", () => {
  it.each(skill.lessons.filter((l) => (l.params as { question: ReverseSetup }).question.practice).map((l) => [l.id]))(
    "%s: plays a full round of mixed modes, silently, with the machine already turned",
    async (id) => {
      const { h, q } = open(id);
      const total = lessonSetup(id).questionsPerRound!;
      for (let i = 1; i <= total; i += 1) {
        expect(h.buttons().some((b) => /turn it around|read aloud|hint/i.test(b)), `${id} #${i}`).toBe(false);
        await answer(h, q(i), true);
      }
      expect(h.results).toHaveLength(1);
      expect(h.koda.count("learning.answered")).toBe(total);
      expect(h.koda.count("speech.say")).toBe(0);
      h.unmount();
    },
  );
});

describe("features", () => {
  it("sound_chimes and haptic_feedback switch off what they say", async () => {
    const run = async (features: Record<string, boolean>) => {
      const { h, q } = open("undo-a-plus", { features, questions: 2 });
      await answer(h, q(1));
      const out = { sound: h.koda.count("sound.play"), buzz: h.koda.count("haptics.success") };
      h.unmount();
      return out;
    };
    const on = await run({});
    const off = await run({ sound_chimes: false, haptic_feedback: false });
    expect(on.sound).toBeGreaterThan(0);
    expect(on.buzz).toBeGreaterThan(0);
    expect(off.sound).toBe(0);
    expect(off.buzz).toBe(0);
  });

  it("audio_speech off removes the read-aloud button", () => {
    const on = open("undo-a-plus");
    const hasRead = (h: ActivityHarness) => h.buttons().some((b) => /read|hear|listen/i.test(b));
    const spoken = hasRead(on.h);
    on.h.unmount();
    const off = open("undo-a-plus", { features: { audio_speech: false } });
    expect(spoken).toBe(true);
    expect(hasRead(off.h)).toBe(false);
    off.h.unmount();
  });
});
