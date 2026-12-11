import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { estimateCost, KodaUsageTable, type KodaUsageRow } from "./KodaUsagePanel";

/**
 * What Koda's talk and writing cost per plan, for the owner deciding limits.
 *
 * The cost is an estimate from prices the owner typed in; with none typed in
 * it says nothing rather than "$0.00", which would read as free.
 */

const family: KodaUsageRow = {
  planId: "family",
  learners: 3,
  talkMinutes: 42.5,
  writing: 120,
  talkTokensIn: 1_000_000,
  talkTokensOut: 500_000,
  writingTokensIn: 200_000,
  writingTokensOut: 100_000,
};

describe("cost estimate", () => {
  it("adds talk and writing tokens at their own prices", () => {
    const prices = { talkIn: 3, talkOut: 12, writingIn: 0.5, writingOut: 3 };
    // 3 + 6 + 0.1 + 0.3
    expect(estimateCost(family, prices)).toBeCloseTo(9.4);
  });

  it("is unknown when no price is set", () => {
    expect(estimateCost(family, { talkIn: 0, talkOut: 0, writingIn: 0, writingOut: 0 })).toBeNull();
  });
});

describe("the usage table", () => {
  it("shows one row per plan, with a dash for cost when unpriced", () => {
    render(
      <KodaUsageTable
        rows={[family, { ...family, planId: "free", talkMinutes: 0, writing: 30 }]}
        planNames={{ family: "Family", free: "Free" }}
        prices={{ talkIn: 0, talkOut: 0, writingIn: 0, writingOut: 0 }}
      />,
    );

    expect(screen.getByText("Family")).toBeTruthy();
    expect(screen.getByText("Free")).toBeTruthy();
    expect(screen.getByText("42.5")).toBeTruthy();
    expect(screen.getByText("120")).toBeTruthy();
    expect(screen.getAllByText("—").length).toBe(2);
  });

  it("shows the cost when priced", () => {
    render(
      <KodaUsageTable
        rows={[family]}
        planNames={{ family: "Family" }}
        prices={{ talkIn: 3, talkOut: 12, writingIn: 0.5, writingOut: 3 }}
      />,
    );
    expect(screen.getByText("$9.40")).toBeTruthy();
  });
});
