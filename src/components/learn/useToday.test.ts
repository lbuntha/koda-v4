import { renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useTodayAge } from "./useToday";

const state = vi.hoisted(() => ({
  session: null as { learnerBirthYear?: number; platformRole: string } | null,
}));
vi.mock("../../lib/sync/useSession", () => ({ useSession: () => state.session }));

afterEach(() => {
  state.session = null;
});

it("leaves age out of the activity recommendations when birth year is missing", () => {
  state.session = { platformRole: "none" };
  expect(renderHook(useTodayAge).result.current).toBeNull();
});

it("uses the learner's birth year when provided", () => {
  state.session = { learnerBirthYear: new Date().getFullYear() - 8, platformRole: "none" };
  const hook = renderHook(useTodayAge);
  expect(hook.result.current).toBe(8);

  state.session.platformRole = "admin";
  hook.rerender();
  expect(hook.result.current).toBeNull();
});
