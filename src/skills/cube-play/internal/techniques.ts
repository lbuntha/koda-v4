import { parseMoves } from "./notation";

// Start just before each technique so the learner can see what it preserves.
// Each lesson's kidTip says what to look for.
export const techniques = [
  { id: "cross", turns: "F2 R2" },
  { id: "corners", turns: "R' D' R D" },
  { id: "middle", turns: "U R U' R' U' F' U F" },
  { id: "edges", turns: "F R U R' U' F'" },
  { id: "sune", turns: "R U R' U R U2 R'" },
  { id: "swap", turns: "R U R' U' R' F R2 U' R' U' R U R' F'" },
];
export function drill(index: number) {
  const technique = techniques[index];
  const solution = parseMoves(technique.turns);
  return { ...technique, solution, moves: solution.slice().reverse().map(m => -m) };
}
