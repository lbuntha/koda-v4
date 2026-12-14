import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { UISidebar } from "./UISidebar";

const rail = (autoCollapse: boolean, defaultCollapsed = false) => (
  <UISidebar brand={{ title: "Koda" }} autoCollapse={autoCollapse} defaultCollapsed={defaultCollapsed}>
    <div />
  </UISidebar>
);
const folded = (c: HTMLElement) => c.querySelector("aside")!.hasAttribute("data-collapsed");

describe("sidebar folding for a full-width page", () => {
  it("folds while asked, and opens again as it was", () => {
    const { container, rerender } = render(rail(false));
    expect(folded(container)).toBe(false);
    rerender(rail(true));
    expect(folded(container)).toBe(true);
    rerender(rail(false));
    expect(folded(container)).toBe(false);
  });
  it("starts folded on such a page, and stays folded after if the reader had it folded", () => {
    const { container, rerender } = render(rail(true, true));
    expect(folded(container)).toBe(true);
    rerender(rail(false, true));
    expect(folded(container)).toBe(true);
  });
});
