import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { translate } from "../../../lib/i18n";
import { retryMessage, teachingBandFor, teachingContext } from "../teaching";
import { PracticeStepHeader } from "./PracticeStepHeader";

describe("teaching presentation", () => {
  it("uses the supported age boundaries and leaves other ages unchanged", () => {
    expect([4, 5, 6, 7, 9, 10, 12, 13, undefined].map(teachingBandFor)).toEqual([
      undefined, "early", "early", "guided", "guided", "independent", "independent", undefined, undefined,
    ]);
  });

  it("offers concrete support, guided steps and self-checks without changing the question", () => {
    expect(teachingContext("How many?")).toBe("How many?");
    expect(teachingContext("How many?", "early")).toContain("one concrete action");
    expect(teachingContext("How many?", "guided")).toContain("what comes next");
    expect(teachingContext("How many?", "independent")).toContain("check their strategy");
    const hints = ["Count the dots.", "Look at the top row."];
    expect(retryMessage("guided", 2, undefined, hints, "Try")).toBe(hints[0]);
    expect(retryMessage("independent", 2, undefined, hints, "Check")).toBe("Check");
    expect(retryMessage("independent", 3, undefined, hints, "Check")).toBe(hints[0]);
    expect(retryMessage("independent", 2, "Look at the sign.", hints, "Check")).toBe("Look at the sign.");
    expect(retryMessage(undefined, 2, undefined, [], undefined)).toBeUndefined();
  });

  it("keeps read-aloud and hint controls tied to available help", () => {
    const read = vi.fn();
    const ask = vi.fn();
    const props = { stepNumber: 1, totalSteps: 3, title: "How many?", showTip: false, onToggleTip: ask, hintCount: 1 };
    const { rerender } = render(<PracticeStepHeader {...props} teachingBand="early" onReadAloud={read} />);
    fireEvent.click(screen.getByText("Listen"));
    fireEvent.click(screen.getByText("Help me"));
    expect(read).toHaveBeenCalledOnce();
    expect(ask).toHaveBeenCalledOnce();
    rerender(<PracticeStepHeader {...props} teachingBand="guided" />);
    expect(screen.queryByText("Listen")).toBeNull();
    expect(screen.getByText("Get a hint")).toBeTruthy();
    rerender(<PracticeStepHeader {...props} teachingBand="independent" hintCount={0} />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("has English and Khmer copy for every teaching prompt", () => {
    for (const band of ["early", "guided", "independent"]) {
      for (const field of ["hint", "retry", "reflect", "perfect"]) {
        const key = `round.teaching.${band}.${field}`;
        expect(translate(key, {}, "en")).not.toBe(key);
        expect(translate(key, {}, "km")).toMatch(/[\u1780-\u17ff]/);
      }
    }
  });
});
