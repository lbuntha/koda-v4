# SC8-00 · Plaza traffic and transport

The first bus line uses the existing plaza road in both Classic layouts.
It runs clockwise from east to south to west to north and back to east.
Each stop serves a walking connection. A stop does not represent a specific
building or reserve a place in a doorway queue.

## Scene data

`CityHandle.traffic` comes from [cityTraffic.ts](../src/world/city/cityTraffic.ts).
Angles are radians from the positive X axis towards positive Z. Distances
are metres. Cars and the bus use the same `position(angle)`.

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

## SC8-01 · Plaza signals

The upper red light tells approaching vehicles to stop. The lower green
light lets cars proceed subject to the existing crowd check. Nearby paths
within 1.7 metres share a signal. The stripes mark the plaza crossings.

Koda, friends and residents request a crossing automatically when heading
towards it within 2.8 metres. They renew the request while waiting so a
redirect or departure can release it. A car already within 1.55 metres of
the crossing clears it first. Approaching cars stop 1.85 metres before
the centre. The walk phase lasts at least two seconds and stays active
while pedestrians occupy the crossing.

## SC8-02 · Plaza bus

The yellow bus takes the first car's place when the line has at least two
usable stops. It starts at the first stop and waits three seconds there
and at each subsequent stop. The bus follows the same signals and crowd
checks as the cars. It stops at the exact stop angle even when a frame
would carry it past the stop. After the last stop it returns to the first.

Reduced motion parks the vehicles beside the plaza stops and excludes
them from the signal controller.

## SC8-03 · Learning trips by bus

In the City Hall plan, choose **Take the bus** for a mapped activity with
a walking route. The option is hidden when motion is reduced or the line
is unavailable. Koda walks to the closest reachable stop, waits for the
yellow bus to halt, and boards automatically. The camera follows the bus.
Koda gets off at the closest distinct stop with a route to the destination
and walks to a free doorway spot. Arrival leaves the activity selected.

**Start here** cancels the journey before launching the selected activity.
Changing venues or leaving the plan also cancels the trip. Cancelling
aboard restores Koda at the boarding point. Each wait for a bus stop is
limited to 90 seconds of scene time so a stalled bus cannot trap a trip.

## Learning journey

Keep the selected activity and destination through the trip. Use SC2 walking
routes to reach the stop and SC3 waiting spots for the final door approach.
Keep **Start here** available during travel and when transport is unavailable.
Cancel pending travel on direct start so a late arrival cannot launch the
activity a second time.

## SC8-04 · Stop markers and small screens

A yellow bus on a blue circle marks each waiting point when buses run.
A yellow ring marks the boarding point until Koda boards, then the exit
until Koda gets off. Cancelling or changing trips clears the ring.
The markers sit on the ground and add no obstacles or tap targets.

In portrait mode the choices can use up to 58% of the stage. During the
ride the panel returns to the 40% limit and shows the journey phase in
place of the study estimate and reason.

Chrome viewport checks used World3D and CityTravelControls in a GlassPanel
with a sample activity. At 360 × 640 the Khmer controls fit in 330 px
before departure and 219 px during travel. At 390 × 844 the English
waiting and riding panels used 206 px. Desktop was checked at 1200 × 800.
The preview advanced six simulation steps per rendered frame and paused
for screenshots. This checks layout, not phone performance. The full
City Hall plan with longer lesson titles still needs a device check.

## City Hall journey review · 2026-12-22

Chrome ran KodaCityPage with its 3D scene, City Hall plan panel and a
sample learner plan. The preview accelerated scene updates and recorded
the lesson callback. In English (390 × 844) and Khmer (360 × 640),
**Start here** stayed fully visible before boarding, during the ride
and at school. Arrival did not launch anything. Tapping Start handed
off `addition/count-on` at `school` exactly once in each run.

The arrival panel now drops the duplicate place name and reason. Short
portrait screens also hide the progress bar when travel choices or arrival
actions are shown. The Khmer arrival panel fit in 323 px. Secondary
actions on the initial Khmer plan still require scrolling. Scene tests
cover trips from City Hall to School and Library with residents present.

Kakada reported a good result on iPhone on 2026-12-22 using the local
development server at `bb2e02b0`. No defect was reported. Individual
scenarios were not separately confirmed.

For a repeat check, open City Hall with a
long lesson title, take the bus, rotate during the ride, then confirm
the correct lesson opens once and returns to the right venue. Repeat
with Start here during travel and check for a delayed second launch.
