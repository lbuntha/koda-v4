import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { UISidebar, UISidebarProfile } from "./UISidebar";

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

it.each([false, true])("keeps the account menu accessible without a duplicate portrait (collapsed %s)", (collapsed) => {
  const open = vi.fn();
  const profile = { name: "Thana", role: "Grade 2", avatarSeed: "koda:violet" };
  const { getByRole } = render(
    <UISidebar brand={{ title: "Koda" }} defaultCollapsed={collapsed}
      footer={<UISidebarProfile profile={profile} hasMenu onClick={open} />}>
      <div />
    </UISidebar>
  );
  const button = getByRole("button", { name: /Thana/ });
  expect(button.querySelector("img")).toBeNull();
  expect(button.querySelector("svg")).not.toBeNull();
  expect(button.textContent?.includes("Grade 2")).toBe(!collapsed);
  fireEvent.click(button);
  expect(open).toHaveBeenCalledOnce();
});
