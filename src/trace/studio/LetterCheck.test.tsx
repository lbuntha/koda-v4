import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("../data/api", () => ({ saveStudioItem: vi.fn(async () => ({})), deleteStudioItem: vi.fn(), fetchStudioItems: vi.fn(async () => ({ items: [], ids: [] })) }));

import { GOLDEN_ITEMS } from "../fixtures/items";
import { looked } from "./autoTest";
import { TraceDrafts, newDraft, strokesPrint } from "./drafts";
import { LetterCheck } from "./LetterCheck";

it("one tap approves a letter and moves to the next; the last one closes", () => {
  const make = (id: string) => {
    const d = newDraft({ ...structuredClone(GOLDEN_ITEMS[0]), id, title: id });
    const strokes = strokesPrint(d.item);
    return { ...d, tests: Object.fromEntries(d.plan.steps.map((s) => [s.id, { score: 95, accepted: true, strokes, auto: true as const }])) };
  };
  TraceDrafts.saveAll([make("one"), make("two")]);
  const done = vi.fn();
  const ui = () => <LetterCheck drafts={["one", "two"].map((id) => TraceDrafts.get(id)!)} onFix={vi.fn()} onDone={done} />;
  const { rerender } = render(ui());
  const right = () => fireEvent.click(screen.getByRole("button", { name: /looks right/i }));
  expect(screen.getByRole("img", { name: "one" })).toBeTruthy();
  right();
  rerender(ui());
  expect(looked(TraceDrafts.get("one")!)).toBe(true);
  expect(screen.getByRole("img", { name: "two" })).toBeTruthy();
  expect(done).not.toHaveBeenCalled();
  right();
  expect(done).toHaveBeenCalledTimes(1);
});
