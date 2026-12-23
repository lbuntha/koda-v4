import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RestSession, type RestKind } from "./RestSession";

const setup = (kind: RestKind, calm: object = {}) => {
  const on = { onBreath: vi.fn(), onSound: vi.fn(), onRead: vi.fn(), onExit: vi.fn() };
  const sound = { sound: "rain", volume: 0.5, allowed: true, pick: vi.fn(), setVolume: vi.fn(), turnOn: vi.fn(), ...calm };
  const card = (covered: boolean) => <RestSession kind={kind} calm={sound as never} covered={covered} {...on} />;
  const view = render(card(false));
  return { ...on, sound, view, cover: (covered: boolean) => view.rerender(card(covered)) };
};
const tap = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

it("leads six slow breaths in one minute, then asks if they are ready to read", () => {
  const { onBreath, onRead } = setup("breathe");
  expect(screen.getByText("Breathe in")).toBeTruthy();
  wait(4500);
  expect(screen.getByText("Breathe out")).toBeTruthy();
  expect(onBreath.mock.lastCall![0]()).toBeGreaterThan(0.9);
  wait(6000);
  expect(screen.getByRole("img", { name: "Breath 2 of 6" })).toBeTruthy();
  wait(50_000);
  expect(screen.getByText("Ready to read?")).toBeTruthy();
  expect(onBreath).toHaveBeenLastCalledWith(null);
  tap("Read");
  expect(onRead).toHaveBeenCalledTimes(1);
});

it("listens for up to three minutes, on while another card covers it", () => {
  const { cover } = setup("listen");
  expect(screen.getByRole("timer").textContent).toBe("3:00");
  cover(true);
  wait(60_000);
  cover(false);
  expect(screen.getByRole("timer").textContent).toBe("2:00");
  wait(121_000);
  expect(screen.getByText("Ready to read?")).toBeTruthy();
});

it("can be left at any moment, and Koda goes back to the book", () => {
  const { onExit, onBreath, view } = setup("listen");
  tap("Stop resting");
  expect(onExit).toHaveBeenCalledTimes(1);
  view.unmount();
  expect(onBreath).toHaveBeenLastCalledWith(null);
});

it("never pretends to play: offers a sound when it is quiet, or sound itself when it is off", () => {
  const quiet = setup("listen", { sound: "off" });
  expect(screen.getByText("No sound is playing.")).toBeTruthy();
  tap("Choose a sound");
  expect(quiet.onSound).toHaveBeenCalled();
  quiet.view.unmount();
  const off = setup("listen", { allowed: false });
  tap("Turn sound on");
  expect(off.sound.turnOn).toHaveBeenCalled();
});
