import { describe, expect, it } from "vitest";
import { answerChoices, buildMaze, directions, stepIn, stops, type Direction } from "./adventure";

describe("Counting Adventure mazes", () => {
  it.each(stops)("can reach every $id object without crossing a wall", (stop) => {
    const maze = buildMaze(stop, () => 0.61);
    const queue = [maze.start];
    const visited = new Set<string>();
    for (const position of queue) {
      for (const direction of Object.keys(directions) as Direction[]) {
        const next = stepIn(maze, position, direction);
        const key = `${next.x},${next.z}`;
        if (next !== position && !visited.has(key)) {
          expect(maze.grid[next.z][next.x]).toBe(true);
          visited.add(key);
          queue.push(next);
        }
      }
    }
    const targets = new Set(maze.findables.map(({ x, z }) => `${x},${z}`));
    expect(targets.size).toBe(maze.findables.length);
    expect(maze.findables.length).toBe(stop.total - 1);
    for (const target of targets) expect(visited.has(target)).toBe(true);
    expect(stepIn(maze, maze.start, "down")).toBe(maze.start);
  });

  it("offers exactly one correct answer among four positive choices", () => {
    for (let total = 2; total <= 18; total++) {
      for (const sample of [0, 0.33, 0.65, 0.99]) {
        const choices = answerChoices(total, () => sample);
        expect(new Set(choices).size).toBe(4);
        expect(choices.filter((choice) => choice === total)).toHaveLength(1);
        expect(Math.min(...choices)).toBeGreaterThan(0);
      }
    }
  });
});
