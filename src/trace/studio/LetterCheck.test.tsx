import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";

vi.mock("../data/api", () => ({ saveStudioItem: vi.fn(async () => ({})), deleteStudioItem: vi.fn(), fetchStudioItems: vi.fn(async () => ({ items: [], ids: [] })) }));

import { GOLDEN_ITEMS } from "../fixtures/items";
import { verdict } from "./autoTest";
import { TraceDrafts, newDraft, strokesPrint } from "./drafts";
import { LetterCheck } from "./LetterCheck";
import { standingOf } from "./standing";

const make = (id: string) => {
  const d = newDraft({ ...structuredClone(GOLDEN_ITEMS[0]), id, title: id });
  const strokes = strokesPrint(d.item);
  return { ...d, tests: Object.fromEntries(d.plan.steps.map((s) => [s.id, { score: 95, accepted: true, strokes, auto: true as const }])) };
};

it("each letter gets its own answer, by tap or key, then the next comes; the last one ends", () => {
  TraceDrafts.saveAll([make("one"), make("two"), make("three")]);
  const done = vi.fn();
  const ui = () => <LetterCheck drafts={["one", "two", "three"].map((id) => TraceDrafts.get(id)!)} standing={(d) => standingOf(d, null)} onEdit={vi.fn()} onDone={done} />;
  const { rerender } = render(ui());
  expect(screen.getByRole("img", { name: "one" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /looks right/i }));
  rerender(ui());
  expect(verdict(TraceDrafts.get("one")!)).toBe("right");
  expect(screen.getByRole("img", { name: "two" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Needs fixing" }));
  rerender(ui());
  expect(verdict(TraceDrafts.get("two")!)).toBe("wrong");
  expect(screen.getByRole("img", { name: "three" })).toBeTruthy();
  expect(done).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: "Enter" });
  expect(verdict(TraceDrafts.get("three")!)).toBe("right");
  expect(done).toHaveBeenCalledTimes(1);
});
