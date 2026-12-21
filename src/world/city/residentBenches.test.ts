import { expect, it } from "vitest";
import { createActor } from "../../skills/kit/world3d/avatar/actor";
import { benchSeat } from "../../skills/kit/world3d/objects/publicObjects";
import { residentBenches } from "./residentBenches";

const seat = benchSeat(0, 0);
function setup() {
  const actor = createActor({ x: 0, y: 0, z: -3 });
  const benches = residentBenches([seat], (_, to) => [{ ...to, y: 0 }]);
  async function run(seconds: number) {
    for (let i = 0; i < seconds * 60; i++) {
      benches.update(actor, 1 / 60);
      actor.step(1 / 60);
      await Promise.resolve();
    }
  }
  return { actor, benches, run };
}

it("holds a single bench from departure until standing, then releases it", async () => {
  const { benches, actor, run } = setup();
  const other = createActor();
  expect(benches.tryRest(actor, undefined, [], 6)).toBe(true);
  expect(benches.tryRest(other, undefined, [], 6)).toBe(false);
  await run(5);
  expect(actor.pose().sit).toBe(1);
  expect(benches.tryRest(other, undefined, [], 6)).toBe(false);
  await run(7);
  expect(actor.pose().sit).toBe(0);
  expect(benches.update(actor, 0)).toBe(false);
  expect(benches.tryRest(other, undefined, [], 6)).toBe(true);
});

it.each([0.25, 5])("gives Koda priority after %s seconds without resuming a cancelled sit", async delay => {
  const { benches, actor, run } = setup();
  expect(benches.tryRest(actor, undefined, [], 20)).toBe(true);
  await run(delay);
  benches.yieldToLearner(seat);
  await run(1);
  expect(actor.pose().sit).toBe(0);
  expect(benches.update(actor, 0)).toBe(false);
  expect(benches.tryRest(actor, seat, [], 6)).toBe(false);
  expect(benches.tryRest(actor, undefined, [seat.at], 6)).toBe(false);
});

it("keeps a second resident off the bench through hand-back until Koda leaves", async () => {
  const { benches, actor, run } = setup();
  const other = createActor({ x: 0, y: 0, z: -4 });
  expect(benches.tryRest(actor, undefined, [], 20)).toBe(true);
  await run(5);
  expect(actor.pose().sit).toBe(1);
  benches.yieldToLearner(seat);
  benches.yieldToLearner(seat);
  expect(benches.tryRest(other, undefined, [], 6)).toBe(false);
  await run(1);
  expect(actor.pose().sit).toBe(0);
  expect(benches.tryRest(other, seat, [], 6)).toBe(false);
  expect(benches.tryRest(other, undefined, [seat.at], 6)).toBe(false);
  expect(benches.tryRest(other, undefined, [], 6)).toBe(true);
  benches.dispose();
});

it("skips inaccessible benches and ignores pending arrivals after disposal", async () => {
  const { benches, actor, run } = setup();
  expect(residentBenches([seat], () => []).tryRest(actor, undefined, [], 6)).toBe(false);
  benches.tryRest(actor, undefined, [], 6);
  benches.dispose();
  await run(5);
  expect(actor.pose().sit).toBe(0);
});
