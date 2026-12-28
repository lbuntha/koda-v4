// One-based question numbers. Keep the early rounds small, then extend the range.
type Range = [number, number];

export function preKRange(mode: "row" | "scatter" | "fill" | "complement" | "teen" | "tens", index: number): Range {
  const step = Math.min(4, Math.max(0, index - 1));
  switch (mode) {
    case "row": return [Math.max(2, 1 + step), 2 + step];
    case "scatter": return [2 + step, 3 + step];
    case "fill": return [5 + step, 5 + step];
    case "complement": return [Math.max(2, 8 - 2 * step), 8 - step];
    case "teen": return [11 + step, 11 + 2 * step];
    case "tens": return [2 + step, 2 + step];
  }
}

export function preKDots(index: number) {
  const countRange: Range = index === 1 ? [1, 2] : [2, Math.min(5, Math.max(3, index))];
  const partRange: Range = index < 3 ? [1, 2] : [1, 3];
  return {
    countRange, partRange,
    choices: index <= 2 ? 2 : 3,
    flashMs: index <= 2 ? 0 : Math.max(2000, 3000 - (index - 3) * 500),
  };
}

// Positions in a 3 × 3 die face, in reading order.
export const dieFaces = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8]];
