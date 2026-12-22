import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { GlassNotice } from "./GlassNotice";

it("is a quiet status line with no buttons", () => {
  render(<GlassNotice side="left">Time to rest soon.</GlassNotice>);
  const line = screen.getByRole("status");
  expect(line.textContent).toBe("Time to rest soon.");
  expect(line.className).toContain("left-3");
  expect(line.className).toContain("pointer-events-none");
  expect(screen.queryByRole("button")).toBeNull();
});
