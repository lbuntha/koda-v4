import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useWayOffer } from "./useWayOffer";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());
const after = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

const start = (more: Partial<{ opens: boolean; busy: boolean }> = {}) => {
  const koda = { x: 0, z: 0 };
  const make = vi.fn(() => ["school"]);
  const view = renderHook((p: { busy: boolean }) => useWayOffer({ pose: () => koda, wait: () => 5000, opens: true, make, ...more, busy: p.busy }), { initialProps: { busy: more.busy ?? false } });
  return { koda, make, view, offer: () => view.result.current };
};

describe("offering the way", () => {
  it("waits, opens once, then folds into the small button that opens it again", () => {
    const { offer, make } = start();
    after(4000);
    expect(offer().shown).toBeNull();
    after(3000);
    expect(offer().shown).toEqual(["school"]);
    after(5000);
    expect(make).toHaveBeenCalledTimes(1);
    after(9000);
    expect(offer()).toMatchObject({ shown: null, small: true });
    act(() => offer().open());
    expect(offer()).toMatchObject({ shown: ["school"], small: false });
  });
  it("goes when Koda moves, and waits for Koda to stand again", () => {
    const { offer, koda } = start();
    after(7000);
    koda.x = 2;
    after(500);
    expect(offer().shown).toBeNull();
    after(3000);
    expect(offer().shown).toBeNull();
    after(4000);
    expect(offer().shown).not.toBeNull();
  });
  it("gives an older child only the small button", () => {
    const { offer } = start({ opens: false });
    after(7000);
    expect(offer()).toMatchObject({ shown: null, small: true });
  });
  it("stays away while something else is going on", () => {
    const { offer, view } = start({ busy: true });
    after(20_000);
    expect(offer().shown).toBeNull();
    view.rerender({ busy: false });
    after(7000);
    expect(offer().shown).not.toBeNull();
  });
});
