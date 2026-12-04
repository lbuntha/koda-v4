import { beforeEach, describe, expect, it } from "vitest";
import { CHALLENGE_AT, MASTERED, PracticeScores, missedAgain, nextQuestion, scoreAfter, startQueue } from "./mastery";

type Q = { key: string; challenge: boolean; scored: boolean };
const q = (key: string, challenge = false, scored = true): Q => ({ key, challenge, scored });

/** Serve `n` questions at `score`, returning their keys. */
function serve(s: ReturnType<typeof startQueue<Q>>, n: number, score = 0) {
  const keys: string[] = [];
  for (let i = 0; i < n; i++) {
    const r = nextQuestion(s, score);
    keys.push(r.q.key);
    s = r.s;
  }
  return { keys, s };
}

describe("mastery", () => {
  beforeEach(() => PracticeScores.reset());

  it("adds 15, takes 8, and in the Challenge Zone 10 either way, kept within 0–100", () => {
    expect(MASTERED).toBe(100);
    expect(CHALLENGE_AT).toBe(80);
    expect(scoreAfter(0, true)).toBe(15);
    expect(scoreAfter(5, false)).toBe(0);
    expect(scoreAfter(79, true)).toBe(94);
    expect(scoreAfter(80, true)).toBe(90);
    expect(scoreAfter(85, false)).toBe(75);
    expect(scoreAfter(95, true)).toBe(100);
  });

  it("serves challenge questions from 80, normal ones below", () => {
    const s = startQueue([q("a"), q("b")], [q("x", true), q("y", true)], 3);
    expect(serve(s, 4, 40).keys.every((k) => k === "a" || k === "b")).toBe(true);
    expect(serve(s, 4, 80).keys.every((k) => k === "x" || k === "y")).toBe(true);
    // No challenge questions at all: the normal ones go on in the zone.
    expect(serve(startQueue([q("a"), q("b")], [], 3), 3, 90).keys.every((k) => k === "a" || k === "b")).toBe(true);
  });

  it("brings a missed question back two questions later", () => {
    let s = startQueue([q("a"), q("b"), q("c"), q("d")], [], 1);
    const first = nextQuestion(s, 0);
    s = missedAgain(first.s, first.q);
    const after = serve(s, 3).keys;
    expect(after[2]).toBe(first.q.key);
    expect(after.slice(0, 2)).not.toContain(first.q.key);
  });

  it("gives an unseen activity priority before a challenge can end the round", () => {
    const normal = [{ ...q("letter"), kind: "same" }, { ...q("sentence"), kind: "answer" }];
    const challenge = [{ ...q("hard-letter", true), kind: "same" }];
    const first = nextQuestion(startQueue(normal, challenge, 3), 0);
    const next = nextQuestion(first.s, 90);
    expect(next.q.key).toBe("sentence");
    expect(nextQuestion(next.s, 90).q.key).toBe("hard-letter");
  });

  it("alternates kinds on the first pass, keeping each kind's own order", () => {
    const k = (key: string, kind: string) => ({ key, kind, challenge: false, scored: true });
    const { keys } = serve(startQueue([k("x1", "x"), k("x2", "x"), k("x3", "x"), k("y1", "y"), k("z1", "z")], [], 4) as never, 5);
    expect(keys).toEqual(["x1", "y1", "z1", "x2", "x3"]);
  });

  it("refills an empty list without repeating the last question", () => {
    let s = startQueue([q("a"), q("b"), q("c")], [], 5);
    const keys: string[] = [];
    for (let i = 0; i < 30; i++) {
      const r = nextQuestion(s, 0);
      keys.push(r.q.key);
      s = r.s;
    }
    for (let i = 1; i < keys.length; i++) expect(keys[i]).not.toBe(keys[i - 1]);
    expect(new Set(keys)).toEqual(new Set(["a", "b", "c"]));
  });

  it("shows an unscored question once per round", () => {
    const { keys } = serve(startQueue([q("a"), q("b"), q("read", false, false)], [], 2), 12);
    expect(keys.filter((k) => k === "read")).toHaveLength(1);
  });

  it("keeps a stop's score per course on this device", () => {
    expect(PracticeScores.get("en", "ens")).toBe(0);
    PracticeScores.set("en", "ens", 40);
    expect(PracticeScores.get("en", "ens")).toBe(40);
    expect(PracticeScores.get("km", "ens")).toBe(0);
  });
});
