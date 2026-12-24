import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { objectSounds } from "../skills/kit/world3d/sound/objectSounds";
import { useDoorSound } from "./useDoorSound";

it("gives a door the City's open and close sounds, and wakes the sound on a tap", () => {
  const play = vi.spyOn(objectSounds, "play").mockReturnValue(true);
  const unlock = vi.spyOn(objectSounds, "unlock").mockImplementation(() => {});
  const { result, unmount } = renderHook(() => useDoorSound("mia"));
  result.current(true);
  result.current(false);
  expect(play.mock.calls.map(([id]) => id)).toEqual(["door", "doorClose"]);
  window.dispatchEvent(new Event("pointerup"));
  unmount();
  window.dispatchEvent(new Event("pointerup"));
  expect(unlock).toHaveBeenCalledTimes(1);
});
