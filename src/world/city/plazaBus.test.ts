import { expect, it } from "vitest";
import { cityStreets } from "./cityStreets";
import { cityTraffic } from "./cityTraffic";
import { classic } from "./classic";
import { classicV2 } from "./classicV2";
import { plazaBus } from "./plazaBus";

it.each([classic, classicV2])("honours a red light and stops on every leg including the return on revision $revision", city => {
  const line = cityTraffic(city, cityStreets(city).roads).bus!;
  const bus = plazaBus(line);
  for (const [i, stop] of line.stops.entries()) {
    const next = line.stops[(i + 1) % line.stops.length];
    for (let second = 0; second < 3; second++) {
      expect(bus.advance(1, bus.angle + .2)).toBe(stop.angle);
    }
    expect(bus.advance(.1, bus.angle)).toBe(stop.angle);
    expect(bus.advance(.1, bus.angle + .02)).toBeCloseTo(stop.angle + .02);
    expect(bus.advance(1, bus.angle + 2 * Math.PI)).toBe(next.angle);
  }
});
