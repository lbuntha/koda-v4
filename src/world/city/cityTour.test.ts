import { expect, it, vi } from "vitest";
import { placeById, type CityPlaceId } from "./places";
import { TOUR, tourCity, type TourStop } from "./cityTour";

/** A City that is walked through at once. */
function town(result: (id: CityPlaceId) => "there" | "changed" = () => "there") {
  let at = { x: -8, y: 0, z: 28.8, yaw: 0 };
  return {
    act: vi.fn(), setRiding: vi.fn(), turnKoda: vi.fn(),
    pose: () => at,
    walkTo: vi.fn(async (id: CityPlaceId) => {
      const answer = result(id);
      if (answer === "there") at = { ...placeById(id).at, y: 0, yaw: Math.PI };
      return answer;
    }),
  };
}

it("says hello, then rides from place to place, never twice to the same one, and tells what each is for", async () => {
  const city = town();
  const said: ("hello" | TourStop | null)[] = [];
  let looks = 40;
  await tourCity(city, { scooter: "violet", say: (line) => said.push(line), live: () => looks-- > 0, wait: async () => undefined });

  expect(said[0]).toBe("hello");
  expect(city.act.mock.calls[0]).toEqual(["wave"]);
  expect(city.setRiding).toHaveBeenCalledWith("violet");
  const stops = said.filter((line): line is TourStop => line !== null && line !== "hello");
  expect(new Set(stops)).toEqual(new Set(TOUR));
  expect(stops.every((stop, i) => stop !== stops[i - 1])).toBe(true);
  /* Round from the door to the visitor. */
  expect(city.turnKoda).toHaveBeenCalledWith(Math.PI);
});

it("stops when nobody looks, and claims no place it did not reach", async () => {
  const say = vi.fn();
  let looks = 6;
  await tourCity(town(() => "changed"), { scooter: "violet", say, live: () => looks-- > 0, wait: async () => undefined });
  expect(say.mock.calls.flat().filter(Boolean)).toEqual(["hello"]);

  const gone = town();
  await tourCity(gone, { scooter: "violet", say, live: () => false, wait: async () => undefined });
  expect(gone.walkTo).not.toHaveBeenCalled();
});
