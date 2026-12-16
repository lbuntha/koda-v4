import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ThingsPanel, type Thing } from "./ThingsPanel";

const thing = (id: string, kind: string, set: string, inRoom = true): Thing => ({
  id, label: id, kind, kindLabel: `${kind}s`, set, setLabel: set, inRoom, picture: () => null,
});

describe("My things", () => {
  it("puts the toy box first, then what is in the room, and a tap picks the piece", () => {
    const onPick = vi.fn();
    render(<ThingsPanel onPick={onPick} things={[thing("bed", "bed", "Starter"), thing("bed:khmer", "bed", "Khmer", false), thing("desk", "desk", "Starter")]} />);
    const sections = screen.getAllByRole("region");
    expect(sections.map((s) => s.getAttribute("aria-label"))).toEqual(["In the toy box", "In your room"]);
    expect(within(sections[0]).getByRole("button", { name: "bed:khmer, In the toy box" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "desk, in your room" }));
    expect(onPick).toHaveBeenCalledWith("desk");
  });

  it("filters by kind and by set", () => {
    render(<ThingsPanel onPick={vi.fn()} things={[thing("bed", "bed", "Starter"), thing("bed:space", "bed", "Space"), thing("desk", "desk", "Starter")]} />);
    fireEvent.click(within(screen.getByRole("group", { name: "Kinds" })).getByRole("button", { name: /desks/ }));
    expect(screen.getAllByRole("button", { name: /in your room/ }).map((b) => b.getAttribute("aria-label"))).toEqual(["desk, in your room"]);
    fireEvent.click(within(screen.getByRole("group", { name: "Kinds" })).getByRole("button", { name: /All/ }));
    fireEvent.click(within(screen.getByRole("group", { name: "Sets" })).getByRole("button", { name: /^Space/ }));
    expect(screen.getAllByRole("button", { name: /in your room/ }).map((b) => b.getAttribute("aria-label"))).toEqual(["bed:space, in your room"]);
  });

  it("splits a big room into a section per kind", () => {
    const many = [...Array.from({ length: 8 }, (_, i) => thing(`bed${i}`, "bed", "Starter")), ...Array.from({ length: 6 }, (_, i) => thing(`desk${i}`, "desk", "Starter"))];
    render(<ThingsPanel onPick={vi.fn()} things={many} />);
    expect(screen.getAllByRole("region").map((s) => s.getAttribute("aria-label"))).toEqual(["beds", "desks"]);
  });

  it("folds a big section to two rows with See all, and searches once there are many", () => {
    const beds = Array.from({ length: 12 }, (_, i) => thing(`bed${i}`, "bed", "Starter"));
    render(<ThingsPanel onPick={vi.fn()} things={beds} />);
    expect(screen.getAllByRole("button", { name: /in your room/ })).toHaveLength(6);
    fireEvent.click(screen.getByRole("button", { name: "See all 12" }));
    expect(screen.getAllByRole("button", { name: /in your room/ })).toHaveLength(12);
    fireEvent.change(screen.getByRole("searchbox", { name: "Find a thing" }), { target: { value: "bed1" } });
    expect(screen.getAllByRole("button", { name: /in your room/ })).toHaveLength(3);
    fireEvent.change(screen.getByRole("searchbox", { name: "Find a thing" }), { target: { value: "sofa" } });
    expect(screen.getByText("Nothing here. Try another filter.")).toBeTruthy();
  });
});
