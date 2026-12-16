import { describe, expect, it } from "vitest";
import { DANCE_LENGTH, DANCE_STYLES, danceRound } from "./dance";

describe("Dance with Koda", () => {
  it("picks a short round from the style's own moves", () => {
    const round = danceRound(DANCE_STYLES.koda);
    expect(round).toHaveLength(DANCE_LENGTH);
    for (const move of round) expect(DANCE_STYLES.koda.moves).toContain(move);
  });

  it("never asks for the same move twice in a row", () => {
    for (let i = 0; i < 50; i++) {
      const round = danceRound(DANCE_STYLES.robot, 8);
      round.slice(1).forEach((move, j) => expect(move).not.toBe(round[j]));
    }
  });

  it("still makes a round from a one-move style", () => {
    expect(danceRound({ id: "one", moves: ["jump"] }, 3)).toEqual(["jump", "jump", "jump"]);
  });

  it("follows the random source, so a round is new each time", () => {
    expect(danceRound(DANCE_STYLES.koda, 4, () => 0)).toEqual(["jump", "wave", "jump", "wave"]);
    expect(danceRound(DANCE_STYLES.koda, 2, () => 0.99)).toEqual(["cheer", "stretch"]);
  });
});
