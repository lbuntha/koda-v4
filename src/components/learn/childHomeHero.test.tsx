import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ChildHomeHero } from "./ChildHomeHero";
import { INVITE_AFTER_MS, INVITE_FOR_MS, INVITE_LEAVE_MS } from "./CityInvite";

const props = { greeting: { hello: "Good morning,", title: "Mia!", line: "What will you learn today?" }, stars: 24, mastered: 8 };

it("greets the child by name, says what the counts are, and keeps Koda in reach", () => {
  const room = vi.fn();
  render(<ChildHomeHero {...props} mascot={<button onClick={room}>Koda</button>} />);
  expect(screen.getByRole("heading", { name: /Good morning, Mia!/ })).toBeTruthy();
  expect(screen.getByText("24").parentElement!.textContent).toContain("24stars");
  expect(screen.getByText("8").parentElement!.textContent).toContain("8mastered");
  fireEvent.click(screen.getByRole("button", { name: "Koda" }));
  expect(room).toHaveBeenCalledOnce();
  expect(screen.getAllByRole("button")).toHaveLength(1);
});

it("still says hello to a child without a name", () => {
  render(<ChildHomeHero {...props} greeting={{ hello: null, title: "Hi there!", line: "Today" }} />);
  expect(screen.getByRole("heading").textContent?.trim()).toBe("Hi there!");
});

it("has Koda invite the child to the City once, then keeps a small way there", () => {
  vi.useFakeTimers();
  try {
    const onOpen = vi.fn();
    const hero = (popup: boolean) => <>{popup && <div role="dialog" aria-modal="true" />}<ChildHomeHero {...props} mascot={<span>Koda</span>} city={{ name: "Mia", onOpen }} /></>;
    const invite = () => screen.queryByRole("button", { name: "Mia, come and see Koda City!" });
    const first = render(hero(true));
    act(() => void vi.advanceTimersByTime(INVITE_AFTER_MS * 2));
    expect(invite()).toBeNull();
    first.rerender(hero(false));
    act(() => void vi.advanceTimersByTime(INVITE_AFTER_MS));
    fireEvent.click(invite()!);
    act(() => void vi.advanceTimersByTime(INVITE_FOR_MS));
    act(() => void vi.advanceTimersByTime(INVITE_LEAVE_MS));
    expect(invite()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Koda City" }));
    expect(onOpen).toHaveBeenCalledTimes(2);
    first.unmount();
    render(hero(false));
    act(() => void vi.advanceTimersByTime(INVITE_AFTER_MS * 2));
    expect(invite()).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
