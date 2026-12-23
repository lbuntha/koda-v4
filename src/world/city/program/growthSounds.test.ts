import { describe, expect, it } from "vitest";
import { growthMoments, type Heard } from "./growthSounds";

type City = Parameters<typeof growthMoments>[0];
const place = (id: string, more = {}) => ({ id, stage: 1, lastNight: null, growingTonight: false, thirsty: false, ...more });
const city = (more = {}) => ({ today: "2026-12-23", growth: [place("library"), place("garden")], visits: [], recent: [], reveal: false, met: {}, ...more }) as unknown as City;

/** Goes in twice: each moment must sound the first time only. */
const twice = (now: City, heard: Heard = {}) => {
  const first = growthMoments(now, heard);
  return [first.play, growthMoments(now, first.heard).play];
};

describe("the growing city's sounds", () => {
  it("an ordinary visit is quiet", () => {
    expect(twice(city())).toEqual([[], []]);
  });

  it("chimes once for what grew in the night, and again for the next night", () => {
    const grew = (night: string) => city({ reveal: true, recent: [place("library", { lastNight: night })] });
    expect(twice(grew("2026-12-22"))).toEqual([["morning"], []]);
    expect(growthMoments(grew("2026-12-23"), { morning: "2026-12-22" }).play).toEqual(["morning"]);
  });

  it("sparkles once when a place will grow tonight", () => {
    const learned = city({ growth: [place("library", { growingTonight: true }), place("garden")] });
    expect(twice(learned)).toEqual([["tonight"], []]);
    const both = city({ growth: [place("library", { growingTonight: true }), place("garden", { growingTonight: true })] });
    expect(growthMoments(both, growthMoments(learned, {}).heard).play).toEqual(["tonight"]);
  });

  it("a thirsty place says nothing, then is happy when the child learns there", () => {
    const dry = growthMoments(city({ growth: [place("library", { thirsty: true })] }), {});
    expect(dry.play).toEqual([]);
    expect(twice(city({ growth: [place("library", { growingTonight: true })] }), dry.heard)).toEqual([["perk"], []]);
  });

  it("welcomes a visitor once a day, and not one already met", () => {
    const visits = [{ active: { start: 0, end: 60 }, visit: { id: "dara" } }];
    expect(twice(city({ visits }))).toEqual([["visitor"], []]);
    expect(growthMoments(city({ visits, met: { dara: "2026-12-23" } }), {}).play).toEqual([]);
  });
});
