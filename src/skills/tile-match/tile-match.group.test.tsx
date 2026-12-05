import { act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { describeGroupPlay, renderActivity } from "../kit/testing";
import { withRaceSeed } from "../host/SkillHost";
import { skill } from ".";
import { freeTiles } from "./internal/board";
import { buildQuestion, type TileSetup } from "./internal/questions";

// Every lesson, mounted twice from one room seed, deals the same first board.
describeGroupPlay(skill);

describe("Tile Match in a race", () => {
  it("keeps the lesson's board size after a clean board, so every player gets the same second board", async () => {
    const lesson = skill.lessons.find((l) => l.id === "count-to-ten")!;
    const params = withRaceSeed(lesson.params as Record<string, unknown>, "room-1") as { question: TileSetup };
    const h = renderActivity(skill.activities.board, { params, settings: { praiseMs: 0 } });
    const q = (n: number) => buildQuestion(params.question, n, "room-1", "INTL");
    // Clear board 1 along its dealt path: 3 stars, which outside a race would grow board 2.
    for (const id of q(1).board.path) {
      const el = h.screen.getByRole("group", { name: /tile board/i }).querySelector(`[data-tile="${id}"]`) as HTMLButtonElement;
      await act(async () => el.click());
    }
    await h.settle(900);
    const shown = [...h.screen.getByRole("group", { name: /tile board/i }).querySelectorAll("[data-tile]")].map((el) => Number(el.getAttribute("data-tile")));
    const two = q(2).board;
    expect(new Set(shown)).toEqual(new Set(freeTiles(two, new Set(two.tiles.map((t) => t.id)))));
    h.unmount();
  });
});
