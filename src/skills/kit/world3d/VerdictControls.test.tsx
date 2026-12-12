import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { VerdictControls } from "./VerdictControls";

describe("VerdictControls", () => {
  it("hands the verdict to the scene, puts the button on the stage, and takes it back when gone", () => {
    const stage = document.createElement("div");
    document.body.appendChild(stage);
    const onVerdict = vi.fn();
    const onAction = vi.fn();
    const { unmount } = render(
      <VerdictControls
        view={{ key: "q1-correct", tone: "correct", title: "Great counting!", message: "5 ducks.", actionLabel: "Next", onAction }}
        stage={stage}
        onVerdict={onVerdict}
      />,
    );
    expect(onVerdict).toHaveBeenLastCalledWith({ key: "q1-correct", tone: "correct", title: "Great counting!", message: "5 ducks." });
    expect(stage.contains(screen.getByRole("button", { name: "Next" }))).toBe(true);
    expect(screen.getByRole("status").textContent).toContain("Great counting!");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(onAction).toHaveBeenCalledTimes(1);
    unmount();
    expect(onVerdict).toHaveBeenLastCalledWith(null);
    stage.remove();
  });

  it("a try-again verdict is announced, and offers the example when there is one", () => {
    const stage = document.createElement("div");
    document.body.appendChild(stage);
    const example = vi.fn();
    render(
      <VerdictControls
        view={{ key: "q1-x", tone: "tryAgain", title: "Not quite", actionLabel: "Try again", onAction: () => {}, example: { label: "See an example", onClick: example } }}
        stage={stage}
        onVerdict={() => {}}
      />,
    );
    expect(screen.getByRole("alert").textContent).toContain("Not quite");
    fireEvent.click(screen.getByRole("button", { name: "See an example" }));
    expect(example).toHaveBeenCalled();
    stage.remove();
  });
});
