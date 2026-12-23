import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { OutfitPreview } from "./OutfitPreview";

vi.mock("./DressingRoom", async () => {
  const { useEffect } = await import("react");
  return {
    default: ({ move, onReady }: { move?: string; onReady: (room: object) => void }) => {
      useEffect(() => onReady({}), [onReady]);
      return <span>{move ?? "idle"}</span>;
    },
  };
});

it("previews either gait, then returns to rest on a second press", async () => {
  render(<OutfitPreview label="Wardrobe" isolated />);
  const walk = await screen.findByRole("button", { name: "Walk" });
  expect(screen.getAllByRole("button")).toHaveLength(2);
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
