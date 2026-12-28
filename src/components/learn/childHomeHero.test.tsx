import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ChildHomeHero } from "./ChildHomeHero";

let learner = "mia";
vi.mock("../../lib/sync", async (original) => ({
  ...(await original<typeof import("../../lib/sync")>()),
  useSession: () => ({ learnerId: learner }),
}));

beforeEach(() => {
  learner = "mia";
  localStorage.clear();
});

const props = { greeting: { title: "Welcome", line: "Today" }, stars: 24, mastered: 8 };

it("shows progress and keeps Koda accessible without a duplicate Profile button", () => {
  const room = vi.fn();
  render(<ChildHomeHero {...props} mascot={<button onClick={room}>Koda</button>} />);
  expect(screen.getByText("24")).toBeTruthy();
  expect(screen.getByText("8")).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Profile" })).toBeNull();
  expect(room).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Hide dashboard" }));
  expect(screen.queryByRole("heading")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Koda" }));
  expect(room).toHaveBeenCalledOnce();
  expect(screen.queryByRole("button", { name: "Profile" })).toBeNull();
});

it("remembers the dashboard setting separately for each learner", () => {
  const first = render(<ChildHomeHero {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Hide dashboard" }));
  first.unmount();
  learner = "sam";
  const second = render(<ChildHomeHero {...props} />);
  expect(screen.getByRole("heading")).toBeTruthy();
  second.unmount();
  learner = "mia";
  render(<ChildHomeHero {...props} />);
  fireEvent.click(screen.getByRole("button", { name: "Show dashboard" }));
  expect(screen.getByRole("heading")).toBeTruthy();
});
