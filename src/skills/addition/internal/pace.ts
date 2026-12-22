import type { Pace, RoundQuestion } from "../../kit";

// Pace follows the work needed. Completing a frame or bridging to ten
// can have a constant total even though the number of moves changes.
function difficulty(question: RoundQuestion & {
  a?: number; b?: number; added?: number; sum?: number; carryInto?: string[];
}) {
  if (question.added !== undefined) return question.added;
  if (question.a !== undefined && question.b !== undefined) {
    const {a,b} = question;
    if (/bridge_|line_path/.test(question.taskKind)) return b;
    if (question.taskKind.includes("count_on")) return Math.min(a,b);
    if (question.taskKind.includes("split_one")) return 10 - a;
    if (question.taskKind.includes("compensate")) return 10 - b%10;
    if (question.taskKind.includes("part_unknown")) return Number(question.expected);
    if (question.carryInto) return 1000 * question.carryInto.length + a + b;
  }
  return question.sum ?? question.itemCount ?? 0;
}

// Addition has carry, gap and sum constraints. Choose between legal draws
// instead of narrowing the two ranges independently and losing valid pairs.
export function pacedQuestion<Q extends RoundQuestion, M = null>(
  setup: object, pace: Pace | undefined, seen: Set<string>,
  draw: (seen: Set<string>, memory: { current: M }) => Q,
  memory: { current: M } = { current: null as M },
): Q {
  if (!pace || ("seed" in setup && setup.seed)) return draw(seen, memory);
  const candidate = () => {
    const used = new Set(seen);
    const memo = { current: memory.current };
    const question = draw(used, memo);
    const size = difficulty(question);
    return { used, memo, question, size };
  };
  const first = candidate();
  const second = candidate();
  const chosen = (second.size - first.size) * pace > 0 ? second : first;
  seen.clear();
  chosen.used.forEach(key => seen.add(key));
  memory.current = chosen.memo.current;
  return chosen.question;
}
