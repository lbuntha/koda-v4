import { describe, expect, it } from "vitest";
import { skill } from ".";
import { buildQuestion, flashText, type TileSetup } from "./internal/questions";

/* When a group clears, the line under the board must be true maths. */
const flashes = (id: string): string[] => {
  const setup = (skill.lessons.find((l) => l.id === id)!.params as { question: TileSetup }).question;
  return [1, 2, 3].flatMap((n) => {
    const { board } = buildQuestion(setup, n, `flash-${id}`, "INTL");
    return board.groups.map((_, g) => flashText(board, board.tiles.filter((t) => t.group === g).slice(0, 3)));
  });
};

describe("what a cleared group says", () => {
  it("lists a fact family, and never calls 4 × 2 equal to 8 ÷ 4", () => {
    for (const id of ["fact-family", "times-divide-family"]) for (const line of flashes(id)) expect(line, id).not.toContain("=");
  });

  it("lists equations and x = … tiles instead of chaining them with equals signs", () => {
    for (const id of ["put-x-in", "solve-for-x", "two-step-equations"]) {
      for (const line of flashes(id)) expect(line, id).toMatch(/^[^:]+: [^:]+$/);
    }
  });

  it("still joins tiles that really are equal", () => {
    for (const line of flashes("add-within-ten")) expect(line).toContain(" = ");
  });
});
