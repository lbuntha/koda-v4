import { act, render, renderHook, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { playSound } from "../../utils/audio";
import { ANSWER_LOOKS } from "./answerReactions";
import { UIAnswerReaction, useAnswerReaction, useReactionMove } from "./UIAnswerReaction";

vi.mock("../../utils/audio", async (real) => ({ ...(await real<object>()), playSound: vi.fn() }));

describe("answer reaction", () => {
  it.each(["right", "wrong", "done"] as const)("%s follows the one settings table", (mood) => {
    const { container } = render(<UIAnswerReaction result={{ mood, n: 1 }}>Words</UIAnswerReaction>);
    expect(screen.getByRole("status").textContent).toBe("Words");
    expect(container.querySelector("[data-reaction]")!.getAttribute("data-reaction")).toBe(ANSWER_LOOKS[mood].koda);
    expect(Boolean(container.querySelector(".ui-burst"))).toBe(Boolean(ANSWER_LOOKS[mood].confetti));
  });

  it("two misses in a row both play, and clear hides it", () => {
    const { result } = renderHook(() => useAnswerReaction());
    act(() => result.current.react("wrong"));
    act(() => result.current.react("wrong"));
    expect(result.current.result).toEqual({ mood: "wrong", n: 2 });
    expect(playSound).toHaveBeenLastCalledWith(ANSWER_LOOKS.wrong.sound);
    act(() => result.current.clear());
    expect(result.current.result).toBeNull();
  });

  it("moves the card with the same settings, but never for reduced motion", () => {
    const motion = vi.spyOn(window, "matchMedia").mockReturnValue({ matches: false } as MediaQueryList);
    const animate = vi.fn(() => ({ cancel: vi.fn() }));
    const card = { current: { animate } as unknown as HTMLElement };
    const { result } = renderHook(() => useReactionMove(card, { mood: "right", n: 1 }));
    expect(animate).toHaveBeenCalledWith(ANSWER_LOOKS.right.move, expect.objectContaining({ duration: ANSWER_LOOKS.right.moveMs }));
    expect(result.current).toBe(ANSWER_LOOKS.right.edge);
    animate.mockClear();
    motion.mockReturnValue({ matches: true } as MediaQueryList);
    renderHook(() => useReactionMove(card, { mood: "wrong", n: 2 }));
    expect(animate).not.toHaveBeenCalled();
    motion.mockRestore();
  });
});
