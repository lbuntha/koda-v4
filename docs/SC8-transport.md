# SC8-00 · Plaza traffic and transport

The first bus line uses the existing plaza road in both Classic layouts.
It runs clockwise from east to south to west to north and back to east.
Each stop serves a walking connection. A stop does not represent a specific
building or reserve a place in a doorway queue.

## Scene data

`CityHandle.traffic` comes from [cityTraffic.ts](../src/world/city/cityTraffic.ts).
Angles are radians from the positive X axis towards positive Z. Distances
are metres. Cars and the future bus use the same `position(angle)`.

- `crossings` lists the intersections of walking links with the lane centre
  in travel order. Keep the existing crowd check for walkers taking shortcuts.
- `bus.stops` gives each vehicle position (`at`) and pedestrian position
  (`wait`). Waiting points sit one metre outside the road. The initial stop
  angles leave at least 1.6 metres between stop and crossing centres.
- `bus.legs` includes the return leg. Use arc length for travel distance.
  A blocked boarding path removes that stop. With fewer than two stops,
  `bus` is null and travel controls should omit the ride option.

## Crossing priority for SC8-01

| Situation | Decision | What may enter |
| --- | --- | --- |
| Empty crossing, no request | drive | Vehicles |
| Empty crossing, pedestrian request | walk | Pedestrians |
| Pedestrians already crossing | walk | Pedestrians |
| Vehicle already crossing | clear | No new entrants until the vehicle exits |
| Both already crossing | hold | No new entrants while the conflict clears |

The signal controller should retain a pedestrian request until it can grant
the walk phase. SC8-00 defines the decision function. Signal timing, visible
crossings, boarding and ride controls are follow-up work.

## Learning journey

Keep the selected activity and destination through the trip. Use SC2 walking
routes to reach the stop and SC3 waiting spots for the final door approach.
Keep **Start here** available during travel and when transport is unavailable.
Cancel pending travel on direct start so a late arrival cannot launch the
activity a second time.
