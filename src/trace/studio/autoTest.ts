/**
 * The Studio test-writes a letter by itself, so nobody writes five steps for
 * each of hundreds of letters.
 *
 * It writes with careful ink through the very scorer a child meets, as the
 * oldest child (held closest to the line) and the youngest (given most room). A step passes when the right writing is accepted and wrong writing —
 * half the letter, a scribble, or another letter of the set — is not.
 *
 * What it cannot know is whether the strokes are how the letter is taught, so
 * the author still watches each one being written and says it looks right.
 */

import { isGuided } from "../art/pictures";
import { pointAt, polylineLength, track } from "../geometry/polyline";
import type { AgeBand, Point, StepId, TraceItem } from "../geometry/types";
import { activityOf } from "../geometry/types";
import { dist } from "../geometry/vec";
import { ideal, idealAll, wobbleAll } from "../score/ink";
import { scoreAttempt } from "../score/score";
import { strokesPrint, type DraftTests, type StepTest, type TraceDraft } from "./drafts";

/** The narrowest path a child is held to: right writing that passes here passes for every age. */
const STRICTEST: AgeBand = "C";
/** The widest: wrong writing refused here is refused for every age. */
const LOOSEST: AgeBand = "A";
/** How far apart the pen's points are, as from a finger on a phone. */
const POINTS = 14;
/** How far a careful hand strays, in canvas units (the page is 1000 wide). */
const CAREFUL = 8;
const UNGUIDED: ReadonlySet<StepId> = new Set(["copy", "memory"]);

/** Items that are written step by step; colouring pictures and drawing lessons are checked another way. */
const isWritten = (item: TraceItem) => activityOf(item) !== "color" && !isGuided(item);

/** The steps with no test on the strokes as they are now. */
function untested(draft: TraceDraft, print: string): StepId[] {
  return draft.plan.steps.map((s) => s.id).filter((id) => draft.tests[id]?.strokes !== print);
}

export function needsAutoTest(draft: TraceDraft): boolean {
  return isWritten(draft.item) && draft.item.strokes.length > 0 && untested(draft, strokesPrint(draft.item)).length > 0;
}

/** Any step was tested by the Studio, so a person has yet to say the letter is right (or has said so). */
export const needsLook = (draft: TraceDraft) => draft.plan.steps.some((s) => draft.tests[s.id]?.auto);
/** What someone said about how it is written, on the strokes as they are now: right, wrong, or nothing yet. */
export const verdict = (draft: TraceDraft, print = strokesPrint(draft.item)): "right" | "wrong" | null =>
  draft.tests.looked?.strokes !== print ? null : draft.tests.looked.accepted ? "right" : "wrong";
export const looked = (draft: TraceDraft, print = strokesPrint(draft.item)) => verdict(draft, print) === "right";
const say = (draft: TraceDraft, accepted: boolean): TraceDraft => ({ ...draft, tests: { ...draft.tests, looked: { accepted, strokes: strokesPrint(draft.item) } } });
export const looksRight = (draft: TraceDraft) => say(draft, true);
export const looksWrong = (draft: TraceDraft) => say(draft, false);

/** Why the Studio's own writing of these strokes did not pass, if it did not. */
export function testFault(draft: TraceDraft, print = strokesPrint(draft.item)): StepTest["why"] | "low" | null {
  for (const s of draft.plan.steps) {
    const test = draft.tests[s.id];
    if (test?.strokes === print && (!test.accepted || test.score < s.pass)) return test.why ?? "low";
  }
  return null;
}

const straight = (pts: Point[]) => dist(pts[0], pts[pts.length - 1]) > 0.75 * polylineLength(pts);

/** Writing that must not pass: the letter without its last part, and a scribble over it. */
function wrongInk(item: TraceItem): Point[][][] {
  const right = idealAll(item, POINTS);
  const out: Point[][][] = [];
  if (right.length > 1) out.push(right.slice(0, -1));
  // Half of a straight line is still a line: only a stroke with a shape of its own can be half written.
  else if (right[0] && right[0].length > 5 && !straight(right[0])) out.push([right[0].slice(0, Math.floor(right[0].length / 2))]);
  const line = [...item.strokes].sort((a, b) => a.order - b.order)[0];
  const pts = line ? ideal(line, POINTS) : [];
  if (pts.length > 5) {
    const t = track(pts);
    out.push([Array.from({ length: 40 }, (_, i) => {
      const p = pointAt(t, (t.length * i) / 39);
      return { x: p.x + 170 * Math.sin(i * 1.9), y: p.y + 170 * Math.cos(i * 2.3) };
    })]);
  }
  return out;
}

function testStep(draft: TraceDraft, step: StepId, siblings: readonly TraceItem[]): Omit<StepTest, "strokes"> {
  if (step === "watch") return { score: 100, accepted: true };
  const { item } = draft;
  const pass = draft.plan.steps.find((s) => s.id === step)?.pass ?? 0;
  const options = { step, sensitivity: item.sensitivity };
  const ink = wobbleAll(item, CAREFUL, 1, POINTS);
  // Only the steps written with no guide can mix a letter up with another of its set.
  const set = UNGUIDED.has(step) && siblings.length > 1 ? { siblings } : {};
  const { score, accepted, feedback } = scoreAttempt(item, ink, { ...options, ...set, ageBand: STRICTEST });
  if (!accepted || score < pass) return { score, accepted: false, why: feedback?.fault === "other" ? "mixed" : "refused" };
  const letThrough = wrongInk(item).some((wrong) => {
    const r = scoreAttempt(item, wrong, { ...options, ageBand: LOOSEST });
    return r.accepted && r.score >= pass;
  });
  if (letThrough) return { score, accepted: false, why: "loose" };
  return { score, accepted: true };
}

/** The page gets a turn between steps, so a set tests itself without the Studio feeling stuck. */
const breathe = () => new Promise<void>((r) => setTimeout(r, 0));

/**
 * The draft's tests with every untested step written. `siblings` are the
 * letters it is taught with. Null when `stopped` says it is no longer wanted.
 */
export async function autoTest(draft: TraceDraft, siblings: readonly TraceItem[] = [], stopped: () => boolean = () => false): Promise<DraftTests | null> {
  const print = strokesPrint(draft.item);
  const tests: DraftTests = { ...draft.tests };
  for (const step of untested(draft, print)) {
    await breathe();
    if (stopped()) return null;
    tests[step] = { ...testStep(draft, step, siblings), strokes: print, auto: true };
  }
  return tests;
}
