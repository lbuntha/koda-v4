import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GlassRecap, GlassRecapLine, GlassRecapSection } from "./GlassRecap";

describe("GlassRecap", () => {
  it("shows the title, labelled parts, tagged lines and both choices", () => {
    const done = vi.fn();
    const next = vi.fn();
    render(
      <GlassRecap title="How did it go?" subtitle="Back from Koda School"
        primary={{ label: "Next step", onClick: next }} secondary={{ label: "Done for now", onClick: done }}>
        <GlassRecapSection label="You practised"><GlassRecapLine text="Count Them All" value="2 rounds · 6 min" /></GlassRecapSection>
        <GlassRecapSection label="Got easier" tone="emerald"><GlassRecapLine text="Doubles" tag={{ label: "Fixed", tone: "emerald" }} /></GlassRecapSection>
      </GlassRecap>,
    );
    expect(screen.getByRole("heading", { name: "How did it go?" })).toBeTruthy();
    expect(screen.getByText("Back from Koda School")).toBeTruthy();
    expect(screen.getByRole("region", { name: "Got easier" }).textContent).toContain("FixedDoubles");
    expect(screen.getByText("2 rounds · 6 min")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Next step" }));
    fireEvent.click(screen.getByRole("button", { name: "Done for now" }));
    expect(next).toHaveBeenCalledOnce();
    expect(done).toHaveBeenCalledOnce();
  });

  it("can stand with no choices", () => {
    render(<GlassRecap title="All done"><p>Rest now.</p></GlassRecap>);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
