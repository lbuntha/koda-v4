import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { OutfitPreview } from "./OutfitPreview";

vi.mock("./DressingRoom", () => ({
  default: ({ move }: { move?: string }) => <span>{move ?? "idle"}</span>,
}));

it("previews either gait, then returns to rest on a second press", async () => {
  render(<OutfitPreview label="Wardrobe" isolated />);
  await screen.findByText("idle");
  const walk = screen.getByRole("button", { name: "Walk" });
  const run = screen.getByRole("button", { name: "Run" });
  fireEvent.click(walk);
  expect(screen.getByText("walk")).toBeTruthy();
  fireEvent.click(run);
  expect(screen.getByText("run")).toBeTruthy();
  expect(walk.getAttribute("aria-pressed")).toBe("false");
  expect(run.getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(run);
  expect(screen.getByText("idle")).toBeTruthy();
});
