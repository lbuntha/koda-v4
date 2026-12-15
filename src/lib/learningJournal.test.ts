import { renderHook, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useLearningJournal } from "./learningJournal";

vi.mock("./sync", () => ({
  accessToken: async () => "test",
  request: async () => ({ learnerId: "mia", events: [], titles: { book: "Mia's book" } }),
}));

it("only exposes journal responses belonging to the requested learner", async () => {
  const { result, rerender } = renderHook(
    (id: string | null) => useLearningJournal(id),
    { initialProps: "mia" as string | null },
  );
  await waitFor(() => expect(result.current.titles.book).toBe("Mia's book"));
  rerender(null);
  expect(result.current.titles).toEqual({});
  rerender("sam");
  expect(result.current.titles).toEqual({});
});
