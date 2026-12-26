import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const webgl = vi.fn(() => true);
vi.mock("../../skills/kit/world3d/supportsWebGL", () => ({ supportsWebGL: () => webgl() }));
vi.mock("../../skills/kit/world3d/World3D", () => ({ prefersMotion: () => true }));
vi.mock("./LiveCity", () => ({ default: () => <p>live city</p> }));

const { CityStage, canRunLiveCity } = await import("./CityStage");

beforeEach(() => {
  webgl.mockReturnValue(true);
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => vi.useRealTimers());

it("runs the live city only where the phone and its internet can carry it", () => {
  expect(canRunLiveCity({})).toBe(true);
  expect(canRunLiveCity({ deviceMemory: 2 })).toBe(false);
  expect(canRunLiveCity({ connection: { saveData: true } })).toBe(false);
  expect(canRunLiveCity({ connection: { effectiveType: "3g" } })).toBe(false);
  webgl.mockReturnValue(false);
  expect(canRunLiveCity({})).toBe(false);
});

it("shows the still at once, and the live city only when asked", async () => {
  const { container, rerender, findByText, queryByText } = render(<CityStage />);
  expect(container.querySelector("img")).toBeTruthy();
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(queryByText("live city")).toBeNull();
  rerender(<CityStage live />);
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(await findByText("live city")).toBeTruthy();
});
