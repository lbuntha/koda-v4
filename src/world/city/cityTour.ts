import { createOutings, type Outing } from "../../skills/kit/world3d/activities/outings";
import type { CityHandle } from "./cityScene";
import { placeById, type CityPlaceId } from "./places";

/**
 * Koda shows a visitor round the City, alone: hello, then from place to place
 * for as long as somebody looks, by scooter or a few steps on foot. At each
 * place Koda turns round and says in one line what children do there.
 *
 * The places all stand on the south street with their fronts to the visitor,
 * so nothing ever comes between them and Koda.
 */
export const TOUR = ["home", "library", "shop", "school"] as const satisfies readonly CityPlaceId[];
export type TourStop = (typeof TOUR)[number];

/** Seconds Koda stays with the visitor before setting off again. */
const HELLO = 5;
const STAY = 4.5;
/** Seconds to turn round from the door to the visitor. */
const TURN = 1;
/** Seconds before a stop is tried again, when the way was blocked. */
const RETRY = 2;

type TourCity = Pick<CityHandle, "act" | "pose" | "setRiding" | "turnKoda" | "walkTo">;

export interface TourOptions {
  /** The colour of the scooter Koda rides. */
  scooter: string;
  /** What Koda says now: its hello, a line for this place, or nothing (on the way). */
  say(line: "hello" | TourStop | null): void;
  /** False once nobody looks any more: the tour ends. */
  live(): boolean;
  random?: () => number;
  /** Settles after so many seconds. */
  wait?(seconds: number): Promise<void>;
}

const MOVES = ["wave", "cheer", "dance"] as const;

export async function tourCity(city: TourCity, { scooter, say, live, random = Math.random, wait = pause }: TourOptions): Promise<void> {
  const outings = createOutings(random);
  const spots = TOUR.map((id): Outing & { id: TourStop } => ({ id, at: placeById(id).at, pull: 1 }));

  say("hello");
  city.act("wave");
  await wait(HELLO);
  if (live()) city.setRiding(scooter);
  while (live()) {
    const stop = outings.next(spots, city.pose())!;
    say(null);
    const there = await city.walkTo(stop.id) === "there";
    if (!live()) return;
    if (!there) {
      await wait(RETRY);
      continue;
    }
    /* Round to the visitor, who looks from the south. */
    city.turnKoda?.(city.pose().yaw);
    await wait(TURN);
    if (!live()) return;
    say(stop.id);
    city.act(MOVES[Math.floor(random() * MOVES.length)]);
    await wait(STAY);
  }
}

const pause = (seconds: number) => new Promise<void>((done) => setTimeout(done, seconds * 1000));
