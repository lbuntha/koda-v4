import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { GlassTopButton } from "./GlassTopButton";

it("is one height with or without words, and a circle when it is only a picture", () => {
  render(<><GlassTopButton aria-label="Map" icon={<svg />} /><GlassTopButton aria-label="Plain view" text="Plain view" icon={<svg />} /><GlassTopButton aria-label="Sound" always text="Rain" icon={<svg />} /></>);
  const buttons = screen.getAllByRole("button");
  for (const button of buttons) expect(button.classList.contains("h-10")).toBe(true);
  expect(buttons[0].classList.contains("w-10")).toBe(true);
  expect(buttons[1].classList.contains("w-10")).toBe(true);
  expect(buttons[2].classList.contains("w-10")).toBe(false);
});
