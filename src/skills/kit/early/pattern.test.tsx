import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { openAt, PATTERN_SETS, playBeat } from "./pattern";
import { PatternRow } from "./PatternRow";
import { PICTURES } from "./Picture";

describe("a pattern", () => {
  it("plays a beat on any things", () => {
    expect(playBeat("AABB", ["cat", "dog"])).toEqual(["cat", "cat", "dog", "dog"]);
    expect(openAt(["cat", "dog", "cat"], 1)).toEqual(["cat", null, "cat"]);
  });

  it("has three different things in each set, all drawn", () => {
    for (const set of PATTERN_SETS) {
      expect(new Set(set).size).toBe(3);
      for (const name of set) expect(PICTURES.has(name), name).toBe(true);
    }
  });

  it("draws each thing in its place, and one gap", () => {
    const { container } = render(<PatternRow places={["apple", null, "apple"]} />);
    expect(container.querySelectorAll('[data-picture="apple"]')).toHaveLength(2);
    expect(container.querySelectorAll("[data-gap]")).toHaveLength(1);
  });
});
