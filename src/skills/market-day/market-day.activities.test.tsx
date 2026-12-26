import { beforeEach, describe, expect, it } from "vitest";
import { renderActivity, type ActivityHarness } from "../kit/testing";
import { skill } from ".";
import { buildQuestion, spokenMoney, type MarketQuestion, type MarketSetup } from "./internal/questions";
import { fewestFrom, typed, waysToPay } from "./internal/money";
import { pairFits } from "./internal/questions";

/*
 * Each mode driven the way a child drives it: tap notes into the tray, tap an
 * item, type on the pad. Questions are rebuilt from the same seed, so the test
 * knows the answer, and the round's own log says whether it was scored right.
 */

// Practice rounds resume from where they stopped; each test starts clean.
beforeEach(() => localStorage.clear());

const setupOf = (id: string): MarketSetup => (skill.lessons.find((l) => l.id === id)!.params as { question: MarketSetup }).question;
const activityOf = (id: string) => skill.activities[skill.lessons.find((l) => l.id === id)!.activity.split("/")[1]];

function open(id: string, opts: { questions?: number; praiseMs?: number } = {}) {
  const question: MarketSetup = { ...setupOf(id), seed: id, ...(opts.questions ? { questionsPerRound: opts.questions } : {}) };
  const h = renderActivity(activityOf(id), { params: { question }, settings: { praiseMs: opts.praiseMs ?? 0 } });
  const q = (n: number): MarketQuestion => buildQuestion(question, n, "x");
  return { h, q };
}

const answered = (h: ActivityHarness) => h.koda.only("learning.answered");
const lastCorrect = (h: ActivityHarness) => JSON.stringify(answered(h).at(-1)!.args).includes('"correct":true');

/** Tap these wallet notes into the tray, by amount. */
async function payWith(h: ActivityHarness, q: MarketQuestion, notes: number[]) {
  for (const n of notes) await h.press(`Add ${spokenMoney(n, q.currency)}`);
}

async function answer(h: ActivityHarness, q: MarketQuestion) {
  const label = (v: string) => { const c = q.choices.find((x) => x.value === v)!; return c.spoken ?? c.label; };
  switch (q.kind) {
    case "choice":
      if (q.mode === "count") for (let i = 0; i < q.pile!.count; i += 1) await h.press(`Add ${spokenMoney(q.pile!.note, q.currency)}`);
      await h.press(label(q.answer!));
      break;
    case "order":
      for (const v of q.order!) await h.press(label(v));
      break;
    case "select": {
      const keys = q.mode === "budget" ? q.select! : (() => {
        const ks = q.items.map((s) => s.key);
        return ks.flatMap((a, i) => ks.slice(i + 1).map((b) => [a, b])).find((p) => pairFits(q, p))!;
      })();
      for (const k of keys) await h.press(new RegExp(`^Pick ${q.choices.find((c) => c.value === k)!.label},`));
      await h.press("Done");
      break;
    }
    case "tray": {
      const way = q.mode === "two-ways"
        ? waysToPay(q.target!, q.wallet).slice(0, 2).map((w) => w.split("+").map(Number))
        : [fewestFrom(q.target!, q.wallet)!];
      for (let i = 0; i < way.length; i += 1) {
        await payWith(h, q, way[i]);
        await h.press(q.mode === "change-build" ? "Give change" : "Pay");
      }
      break;
    }
    case "pad":
      for (const ch of typed(q.answerSteps!, q.answerCurrency ?? q.currency).replace(/\D/g, "")) await h.press(`Type ${ch}`);
      await h.press("Check");
  }
  await h.settle();
}

describe("every lesson", () => {
  it.each(skill.lessons.map((l) => [l.id]))("%s: a right answer is scored right", async (id) => {
    const { h, q } = open(id, { questions: 2 });
    await answer(h, q(1));
    expect(answered(h)).toHaveLength(1);
    expect(lastCorrect(h), q(1).mode).toBe(true);
    h.unmount();
  });
});

describe("paying", () => {
  it("names a short payment, keeps the question, and takes the fix", async () => {
    const { h, q } = open("pay-with-mixed-notes");
    const question = q(1);
    const way = fewestFrom(question.target!, question.wallet)!;
    await payWith(h, question, way.slice(0, -1));
    await h.press("Pay");
    expect(answered(h)).toHaveLength(1);
    expect(lastCorrect(h)).toBe(false);
    expect(h.text()).toMatch(/You still need/);
    await h.press("Try again");
    await payWith(h, question, way.slice(-1));
    await h.press("Pay");
    await h.settle();
    expect(lastCorrect(h)).toBe(true);
    h.unmount();
  });

  it("refuses an empty Pay without scoring it", async () => {
    const { h } = open("pay-with-one-kind");
    await h.press("Pay");
    expect(answered(h)).toHaveLength(0);
    expect(h.text()).toMatch(/Put some notes in the tray first/);
    h.unmount();
  });

  it("takes a note back out of the tray, and Start over empties it", async () => {
    const { h, q } = open("pay-with-mixed-notes");
    const n = q(1).wallet[0];
    await h.press(`Add ${spokenMoney(n, q(1).currency)}`);
    expect(h.buttons()).toContain(`Take back ${spokenMoney(n, q(1).currency)}`);
    await h.press(`Take back ${spokenMoney(n, q(1).currency)}`);
    expect(h.buttons()).not.toContain(`Take back ${spokenMoney(n, q(1).currency)}`);
    await h.press(`Add ${spokenMoney(n, q(1).currency)}`);
    await h.press(/start over/i);
    expect(h.buttons()).not.toContain(`Take back ${spokenMoney(n, q(1).currency)}`);
    h.unmount();
  });

  it("does not take the same notes twice as two ways", async () => {
    const { h, q } = open("two-ways-to-pay");
    const way = waysToPay(q(1).target!, q(1).wallet)[0].split("+").map(Number);
    await payWith(h, q(1), way);
    await h.press("Pay");
    expect(answered(h)).toHaveLength(0);
    await payWith(h, q(1), way);
    await h.press("Pay");
    expect(lastCorrect(h)).toBe(false);
    expect(h.text()).toMatch(/same notes/);
    h.unmount();
  });
});

describe("the till and the stall", () => {
  it("finishes a whole round, both currencies", async () => {
    const { h, q } = open("two-small-items", { questions: 4 });
    for (let i = 1; i <= 4; i += 1) await answer(h, q(i));
    expect(h.results).toHaveLength(1);
    expect(new Set([1, 2, 3, 4].map((i) => q(i).currency)).size).toBe(2);
    h.unmount();
  });

  it("closes a finished round once, however often the last answer is tapped again", async () => {
    const { h, q } = open("meet-the-notes", { questions: 2 });
    await answer(h, q(1));
    await answer(h, q(2));
    expect(h.koda.count("learning.completeLesson")).toBe(1);
    // The last question's notes are still on screen under the result.
    const last = q(2).choices.find((c) => c.value === q(2).answer)!;
    await h.press(last.spoken ?? last.label);
    await h.press(last.spoken ?? last.label);
    await h.settle();
    expect(h.koda.count("learning.completeLesson")).toBe(1);
    expect(h.koda.count("learning.completeLesson")).toBe(1);
    expect(h.results).toHaveLength(1);
    h.unmount();
  });

  it("says which item went over the budget", async () => {
    const { h, q } = open("what-can-i-buy");
    const over = q(1).items.find((s) => s.price > q(1).have!)!;
    await h.press(new RegExp(`^Pick ${q(1).choices.find((c) => c.value === over.key)!.label},`));
    await h.press("Done");
    expect(lastCorrect(h)).toBe(false);
    expect(h.text()).toMatch(/more than/);
    h.unmount();
  });

  it("practice has no hints and no read-aloud", async () => {
    const { h } = open("practice-totals");
    expect(h.buttons().some((b) => /hint/i.test(b))).toBe(false);
    expect(h.buttons().some((b) => /read.*aloud|listen/i.test(b))).toBe(false);
    h.unmount();
  });
});
