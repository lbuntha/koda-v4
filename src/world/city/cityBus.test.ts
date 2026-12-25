import { expect, it } from "vitest";
import { cityBus } from "./cityBus";
import { cityStreets } from "./cityStreets";
import { cityTraffic } from "./cityTraffic";
import { kodaStreet as classic } from "./kodaStreet";

it.each([classic])("honours a red light and stops on every leg including the return on revision $revision", city => {
  const line = cityTraffic(city, cityStreets(city).roads).bus!;
  const bus = cityBus(line);
  for (const [i, stop] of line.stops.entries()) {
    const next = line.stops[(i + 1) % line.stops.length];
    for (let second = 0; second < 3; second++) {
      expect(bus.advance(1, bus.s + 1)).toBe(stop.s);
    }
    expect(bus.advance(.1, bus.s)).toBe(stop.s);
    expect(bus.advance(.1, bus.s + .2)).toBeCloseTo(stop.s + .2);
    expect(bus.advance(1, bus.s + line.length)).toBe(next.s);
  }
});

it("starts a second bus half the line away", () => {
  const line = cityTraffic(classic, cityStreets(classic).roads).bus!;
  expect(cityBus(line, 4).stoppedAt).toBe(line.stops[4]);
});
