import { translate } from "../../../lib/i18n";
import type { WorkedExample } from "../../kit";
import voice from "../voice.json";

const visuals = {
  row: { question: "★  ★  ★", steps: ["★ 1", "★ 1   ★ 2", "★ 1   ★ 2   ★ 3"] },
  scatter: { question: "●                 ●\n         ●\n                   ●", steps: ["● 1       ● 2", "● 3", "● 4"] },
  compare: { question: "● ●   |   ● ● ● ●", steps: ["● ●", "● ● ● ●", "● ●   |   ● ●   +   ● ●"] },
  dots: { question: "●  ●\n●  ●", steps: ["●  ●", "●  ●", "2 + 2 = 4"] },
  groups: { question: "🟣 🟣   🟢 🟢 🟢", steps: ["🟣 🟣", "🟢 🟢 🟢", "🟣 🟣   🟢 3   🟢 4   🟢 5"] },
  fill: { question: "○ ○ ○ ○ ○\n○ ○ ○ ○ ○", steps: ["● ● ● ● ●\n○ ○ ○ ○ ○", "● ● ● ● ●\n● ● ○ ○ ○", "5 + 2 = 7"] },
  complement: { question: "● ● ● ● ●\n● ○ ○ ○ ○", steps: ["○ ○ ○ ○", "○ 1   ○ 2   ○ 3   ○ 4", "● ● ● ● ●\n● ● ● ● ●"] },
  teen: { question: "● ● ● ● ●\n● ● ● ● ●", steps: ["● ● ● ● ●\n● ● ● ● ●", "● ● ● ● ○\n○ ○ ○ ○ ○", "10 + 4 = 14"] },
  hop: { question: "", steps: [] },
  missing: { question: "5 → ? → 15", steps: ["5", "5 + 5 = 10", "10 + 5 = 15"] },
  bundleTen: { question: "● ● ● ● ●\n● ● ● ● ●", steps: ["● ● ● ● ●\n● ● ● ● ●", "● ● ● ● ● ● ● ● ● ●  →  ▰", "▰ = 10"] },
  bundleHundred: { question: "▰ ▰ ▰ ▰ ▰\n▰ ▰ ▰ ▰ ▰", steps: ["▰ = 10", "▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰ ▰  →  ▦", "▦ = 100"] },
  places: { question: "▦   ▰ ▰   ● ● ●", steps: ["▦ = 100", "▰ ▰ = 20", "100 + 20 + 3 = 123"] },
};

export type CountingExampleKind = keyof typeof visuals;

export const countingExampleKinds = Object.keys(visuals) as CountingExampleKind[];
export const countingExampleStepSizes = voice.workedExamples.variants.hop.map(({ first }) => first);

export function countingExample(kind: CountingExampleKind, step = 2, language?: string): WorkedExample {
  const vars = { first: step, second: step * 2, third: step * 3 };
  const text = (key: string) => translate(`skills.counting.examples.${kind}.${key}`, vars, language);
  const visualsForStep = kind === "hop"
    ? [String(vars.first), `${vars.first} → ${vars.second}`, `${vars.first} → ${vars.second} → ${vars.third}`]
    : visuals[kind].steps;
  return {
    question: text("question"),
    questionVisual: kind === "hop" ? `${vars.first} → ? → ?` : visuals[kind].question,
    steps: visualsForStep.map((visual, index) => ({ text: text(`step${index + 1}`), visual })),
    solution: text("solution"),
  };
}
