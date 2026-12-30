import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UIUnitSection } from "./UIUnitSection";

afterEach(cleanup);

const show = (props: Partial<React.ComponentProps<typeof UIUnitSection>> = {}) => {
  const onToggle = vi.fn();
  render(
    <UIUnitSection id="u5" picture={<i />} title="Putting Groups Together" done={1} total={4} open={false} onToggle={onToggle} {...props} />,
  );
  return { onToggle, header: screen.getByRole("button", { name: /Putting Groups Together/ }) };
};

describe("a unit on the learning path", () => {
  it("unfolds its lessons under its name, and says which it is", () => {
    const { header } = show({ open: true, children: <p>Count Them All</p> });
    expect(header.getAttribute("aria-expanded")).toBe("true");
    expect(document.getElementById(header.getAttribute("aria-controls")!)?.textContent).toBe("Count Them All");
  });

  it("folds to its name and count, and hands the tap back", () => {
    const { header, onToggle } = show({ children: <p>Count Them All</p> });
    expect(header.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText("Count Them All")).toBeNull();
    expect(screen.getByText("1 of 4")).toBeTruthy();
    fireEvent.click(header);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it("is a choice, not a fold, where the lessons show beside the list", () => {
    const { header } = show({ open: true, controls: "panel" });
    expect(header.getAttribute("aria-pressed")).toBe("true");
    expect(header.getAttribute("aria-expanded")).toBeNull();
    expect(header.getAttribute("aria-controls")).toBe("panel");
  });
});
