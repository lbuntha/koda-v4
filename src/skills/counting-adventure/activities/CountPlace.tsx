import React from "react";
import { DuckPondRound } from "./DuckPondRound";
import { OrchardRound } from "./OrchardRound";
import { SeesawRound } from "./SeesawRound";
import type { CountActivityProps } from "./setup";

/** The places a lesson can be played in, by its `place` param. */
const PLACES: Record<string, React.FC<CountActivityProps>> = {
  duckPond: DuckPondRound,
  orchard: OrchardRound,
  seesaw: SeesawRound,
};

/** Count in 3D, in the place the lesson names. */
export const CountPlace: React.FC<CountActivityProps> = (props) => {
  const Place = PLACES[props.params.place ?? "duckPond"] ?? DuckPondRound;
  return <Place {...props} />;
};
