import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GlassFactCard } from "./GlassFactCard";

describe("GlassFactCard", () => {
  it("shows the picture, the fact in both languages, the badge and the count, and closes", () => {
    const onClose = vi.fn();
    render(
      <GlassFactCard picture={<svg data-testid="pic" />} fact="Bees make honey." other="ឃ្មុំធ្វើទឹកឃ្មុំ។" otherLang="km"
        badge="New fact!" found={{ done: 2, total: 20, label: "2/20 found" }} closeLabel="Done" onClose={onClose} />,
    );
    expect(screen.getByRole("dialog", { name: "Bees make honey." })).toBeTruthy();
    expect(screen.getByTestId("pic")).toBeTruthy();
    expect(screen.getByText("ឃ្មុំធ្វើទឹកឃ្មុំ។").getAttribute("lang")).toBe("km");
    expect(screen.getByText("New fact!")).toBeTruthy();
    expect(screen.getByText("2/20 found")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("leaves the badge out for a fact seen before", () => {
    render(<GlassFactCard picture={null} fact="Bees make honey." closeLabel="Done" onClose={() => {}} />);
    expect(screen.queryByText("New fact!")).toBeNull();
  });
});
