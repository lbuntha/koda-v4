import { describe, expect, it } from "vitest";
import { createActor, type Actor, type ActorPose } from "./actor";

const STEP = 1 / 60;
const play = (actor: Actor, seconds: number): ActorPose[] => {
  const frames: ActorPose[] = [];
  for (let t = 0; t < seconds; t += STEP) frames.push(actor.step(STEP));
  return frames;
};
const turns = (xs: number[]) => xs.filter((x, i) => i > 1 && Math.sign(x - xs[i - 1]) * Math.sign(xs[i - 1] - xs[i - 2]) < 0).length;

describe("Koda's standard moves", () => {
  it("stands still and calm: no swing, no lean, blinks now and then", () => {
    const frames = play(createActor(), 6);
    for (const f of frames) {
      expect(Math.abs(f.stride)).toBeLessThan(0.01);
      expect(Math.abs(f.lean)).toBeLessThan(0.01);
      expect(f.wave).toBe(0);
    }
    expect(frames.some((f) => f.blink === 1)).toBe(true);
  });

  it("run: small quick steps, a gentle bob, leaning into it, heading the way it faces", () => {
    const actor = createActor({ x: 0, y: 0, z: 0 }, Math.PI);
    actor.run(2.6);
    const frames = play(actor, 2).slice(60);
    const strides = frames.map((f) => f.stride);
    expect(Math.max(...strides)).toBeGreaterThan(0.4);
    expect(Math.max(...strides.map(Math.abs))).toBeLessThanOrEqual(0.6);
    expect(strides.filter((s, i) => i && Math.sign(s) !== Math.sign(strides[i - 1])).length).toBeGreaterThanOrEqual(4);
    for (const f of frames) {
      expect(f.bob).toBeGreaterThanOrEqual(0);
      expect(f.bob).toBeLessThan(0.08);
      expect(f.lean).toBeGreaterThan(0.05);
      expect(f.lean).toBeLessThan(0.3);
    }
    expect(frames.at(-1)!.z).toBeLessThan(-1.5); // yaw π faces −z
    expect(Math.abs(frames.at(-1)!.x)).toBeLessThan(1e-6);
  });

  it("jump: thrown up against gravity, one jump at a time, stretch up and squash on landing", () => {
    const actor = createActor();
    expect(actor.jump()).toBe(true);
    const up = play(actor, 0.1);
    expect(up.at(-1)!.stretch).toBeGreaterThan(1.02);
    expect(actor.jump()).toBe(false);
    const rest = play(actor, 1.5);
    const heights = [...up, ...rest].map((f) => f.y);
    const top = Math.max(...heights);
    expect(top).toBeGreaterThan(0.5);
    expect(top).toBeLessThan(1);
    expect(turns(heights.slice(0, heights.findIndex((h, i) => i > 3 && h === 0)))).toBe(1);
    expect(Math.min(...rest.map((f) => f.stretch))).toBeLessThan(0.93);
    for (const f of rest.slice(-20)) expect(Math.abs(f.stretch - 1)).toBeLessThan(0.05);
  });

  it("legs tuck together in the air", () => {
    const actor = createActor();
    actor.run(2.6);
    play(actor, 0.6);
    actor.jump();
    expect(Math.abs(play(actor, 0.3).at(-1)!.stride)).toBeLessThan(0.15);
  });

  it("hopTo lands exactly on the target, at its height, then resolves", async () => {
    const actor = createActor();
    let done = false;
    void actor.hopTo({ x: 1, y: 0.2, z: -1 }, 0.5).then(() => (done = true));
    const frames = play(actor, 1.2);
    await Promise.resolve();
    expect(done).toBe(true);
    const end = frames.at(-1)!;
    expect(end.x).toBeCloseTo(1, 5);
    expect(end.y).toBeCloseTo(0.2, 5);
    expect(end.z).toBeCloseTo(-1, 5);
    expect(Math.max(...frames.map((f) => f.y))).toBeGreaterThan(0.6);
  });

  it("walkTo turns toward the spot, walks there, eases to a stop", async () => {
    const actor = createActor();
    let done = false;
    void actor.walkTo({ x: 2, y: 0, z: 0 }).then(() => (done = true));
    const frames = play(actor, 3);
    await Promise.resolve();
    expect(done).toBe(true);
    expect(frames[30].yaw).toBeCloseTo(Math.PI / 2, 1);
    expect(frames.at(-1)!.x).toBeCloseTo(2, 2);
    expect(Math.abs(frames.at(-1)!.stride)).toBeLessThan(0.05);
  });

  it("stumble: one trip forward that settles, never a side-to-side shake", () => {
    const actor = createActor({ x: 0, y: 0, z: 0 }, Math.PI);
    actor.run(2.6);
    play(actor, 0.6);
    actor.stumble();
    const leans = play(actor, 0.9).map((f) => f.lean);
    expect(Math.max(...leans)).toBeGreaterThan(0.3);
    expect(turns(leans)).toBeLessThanOrEqual(3);
    expect(leans.at(-1)!).toBeLessThan(0.3);
  });

  it("stop, face the child, cheer: one happy hop and a wave that ends", async () => {
    const actor = createActor({ x: 0, y: 0, z: 0 }, Math.PI);
    actor.run(2.6);
    play(actor, 0.5);
    actor.run(0);
    actor.face(0);
    let cheered = false;
    void actor.cheer().then(() => (cheered = true));
    const frames = play(actor, 3);
    await Promise.resolve();
    expect(cheered).toBe(true);
    const end = frames.at(-1)!;
    expect(end.yaw).toBeCloseTo(0, 2);
    expect(Math.max(...frames.map((f) => f.y))).toBeGreaterThan(0.2);
    expect(Math.max(...frames.map((f) => Math.abs(f.wave)))).toBeGreaterThan(0.3);
    expect(end.y).toBe(0);
    expect(end.wave).toBe(0);
    expect(end.delight).toBeLessThan(0.5);
  });

  it("talk moves the mouth only; point and think ease in and out", () => {
    const actor = createActor();
    actor.talk(true);
    actor.point(true);
    actor.think(0.5);
    const on = play(actor, 0.4);
    expect(Math.max(...on.map((f) => f.talk))).toBeGreaterThan(0.5);
    expect(on.at(-1)!.point).toBeGreaterThan(0.9);
    expect(on.at(-1)!.tilt).toBeGreaterThan(0.2);
    expect(on.every((f) => f.delight === 0 && f.wave === 0)).toBe(true);
    actor.talk(false);
    actor.point(false);
    const off = play(actor, 1);
    expect(off.at(-1)!.talk).toBeLessThan(0.02);
    expect(off.at(-1)!.point).toBeLessThan(0.02);
    expect(off.at(-1)!.tilt).toBeLessThan(0.02);
  });
});

describe("every show ends calm, back on the ground, facing where it started", () => {
  for (const move of ["nod", "oops", "waveHello", "spin", "dance", "cheer"] as const) {
    it(move, async () => {
      const actor = createActor({ x: 1, y: 0.2, z: 1 }, 0.5);
      let done = false;
      void actor[move]().then(() => (done = true));
      const frames = play(actor, 4);
      await Promise.resolve();
      expect(done).toBe(true);
      const end = frames.at(-1)!;
      expect(end.y).toBeCloseTo(0.2, 5);
      expect(end.x).toBeCloseTo(1, 5);
      expect(end.yaw).toBeCloseTo(0.5, 5);
      expect(end.wave).toBe(0);
      expect(Math.abs(end.lean)).toBeLessThan(0.02);
      expect(Math.abs(end.stretch - 1)).toBeLessThan(0.03);
    });
  }

  it("ACTOR_MOVES names a method for every move", async () => {
    const { ACTOR_MOVES } = await import("./actor");
    const actor = createActor() as unknown as Record<string, unknown>;
    for (const move of ACTOR_MOVES) expect(typeof actor[move]).toBe("function");
  });
});

describe("body life", () => {
  it("running twists and shifts weight with each step and reports footfalls; standing does not", () => {
    const actor = createActor({ x: 0, y: 0, z: 0 }, Math.PI);
    actor.run(2.6);
    const frames = play(actor, 2).slice(60);
    expect(Math.max(...frames.map((f) => Math.abs(f.twist)))).toBeGreaterThan(0.04);
    expect(Math.max(...frames.map((f) => Math.abs(f.roll)))).toBeGreaterThan(0.02);
    const falls = frames.filter((f) => f.footfall > 0).length;
    expect(falls).toBeGreaterThanOrEqual(4); // ~5 a second
    expect(falls).toBeLessThanOrEqual(7);
    const still = play(createActor(), 2);
    expect(still.every((f) => f.footfall === 0 && f.twist === 0)).toBe(true);
  });

  it("a landing reports how hard it was, once", () => {
    const actor = createActor();
    actor.jump();
    const frames = play(actor, 1.2);
    const landings = frames.filter((f) => f.landed > 0);
    expect(landings).toHaveLength(1);
    expect(landings[0].landed).toBeGreaterThan(0.5);
  });
});

describe("rest facing", () => {
  it("after a move, Koda turns back to face the child while waiting", async () => {
    const actor = createActor({ x: 0, y: 0, z: 0 }, Math.PI);
    actor.restFacing(0);
    const waiting = play(actor, 1.5);
    expect(waiting.at(-1)!.yaw).toBeCloseTo(0, 2);
    void actor.walkTo({ x: 0, y: 0, z: -2 });
    const walking = play(actor, 0.4);
    expect(Math.abs(walking.at(-1)!.yaw)).toBeGreaterThan(2.5); // faces where it walks
    const after = play(actor, 3);
    expect(after.at(-1)!.yaw).toBeCloseTo(0, 2);
  });

  it("without restFacing Koda keeps the way they were going", () => {
    const actor = createActor({ x: 0, y: 0, z: 0 }, Math.PI);
    expect(play(actor, 2).at(-1)!.yaw).toBeCloseTo(Math.PI, 5);
  });
});

describe("fall and getUp", () => {
  it("a fall pitches Koda flat on the ground and stops the run until getUp", async () => {
    const actor = createActor({ x: 0, y: 0, z: 0 }, Math.PI);
    actor.run(2.6);
    play(actor, 0.6);
    actor.fall();
    const down = play(actor, 1.2);
    const end = down.at(-1)!;
    expect(end.lean).toBeGreaterThan(1.2);
    expect(end.speed).toBe(0);
    expect(actor.fallen).toBe(true);
    actor.run(2.6); // cannot run while down
    expect(play(actor, 0.5).at(-1)!.speed).toBe(0);
    let up = false;
    void actor.getUp().then(() => (up = true));
    const rising = play(actor, 1.5);
    await Promise.resolve();
    expect(up).toBe(true);
    expect(actor.fallen).toBe(false);
    expect(Math.abs(rising.at(-1)!.lean)).toBeLessThan(0.05);
  });

  it("place() puts a fallen Koda back on their feet", () => {
    const actor = createActor();
    actor.fall();
    play(actor, 1);
    actor.place({ x: 0, y: 0, z: 4 }, Math.PI);
    expect(actor.fallen).toBe(false);
    expect(Math.abs(play(actor, 1).at(-1)!.lean)).toBeLessThan(0.05);
  });
});

describe("yay", () => {
  it("a quick cheer on the move: arms up, still running, no stop and no extra hop", async () => {
    const actor = createActor({ x: 0, y: 0, z: 0 }, Math.PI);
    actor.run(2.6);
    play(actor, 1);
    let done = false;
    void actor.yay().then(() => (done = true));
    const frames = play(actor, 1);
    await Promise.resolve();
    expect(done).toBe(true);
    expect(Math.max(...frames.map((f) => f.delight))).toBeGreaterThan(0.8);
    expect(Math.min(...frames.map((f) => f.speed))).toBeGreaterThan(2.4);
    expect(Math.max(...frames.map((f) => f.y))).toBe(0);
    expect(frames.at(-1)!.delight).toBeLessThan(0.3);
  });

  it("walkPath goes round the corners without stopping, and eases to a stop only at the end", async () => {
    const koda = createActor({ x: 0, y: 0, z: 0 });
    let done = false;
    void koda.walkPath([{ x: 1.5, y: 0, z: 0 }, { x: 1.5, y: 0, z: -1.5 }, { x: 0, y: 0, z: -1.5 }]).then(() => (done = true));
    const frames: ActorPose[] = [];
    for (let i = 0; i < 600 && !done; i++) {
      frames.push(koda.step(STEP));
      await Promise.resolve();
    }
    expect(done).toBe(true);
    const end = koda.pose();
    expect(end.x).toBeCloseTo(0, 2);
    expect(end.z).toBeCloseTo(-1.5, 2);
    // Never comes to a halt at a corner: once walking, speed stays up until the last stretch.
    const walking = frames.slice(frames.findIndex((f) => f.speed > 1.5));
    const corner = walking.slice(0, Math.floor(walking.length * 0.7));
    expect(Math.min(...corner.map((f) => f.speed))).toBeGreaterThan(0.8);
  });

  it("sitDown backs onto the seat facing the same way, sits with the legs out, and standUp gets up again", async () => {
    const koda = createActor({ x: 0, y: 0, z: 0.4 }, 0);
    let sat = false;
    void koda.sitDown({ x: 0, y: 0.45, z: 0 }).then(() => (sat = true));
    for (let i = 0; i < 120 && !sat; i++) {
      koda.step(STEP);
      await Promise.resolve();
    }
    expect(sat).toBe(true);
    const seated = koda.step(STEP);
    expect(seated.sit).toBeCloseTo(1, 1);
    expect(seated.z).toBeCloseTo(0, 2);
    expect(Math.abs(seated.yaw)).toBeLessThan(0.05); // never turned round to face the seat
    expect(seated.y).toBeGreaterThan(-0.1);
    let up = false;
    void koda.standUp().then(() => (up = true));
    for (let i = 0; i < 120 && !up; i++) {
      koda.step(STEP);
      await Promise.resolve();
    }
    expect(up).toBe(true);
    expect(koda.step(STEP).sit).toBeLessThan(0.05);
  });

  it("wakeStretch: arms up with a yawn, a bend to each side, down to the toes, then a hop", async () => {
    const koda = createActor({ x: 0, y: 0, z: 0 }, 0);
    let done = false;
    void koda.wakeStretch().then(() => (done = true));
    const seen = { arms: 0, yawn: 0, left: 0, right: 0, bend: 0, up: 0 };
    for (let i = 0; i < 300 && !done; i++) {
      const p = koda.step(1 / 60);
      seen.arms = Math.max(seen.arms, p.delight);
      seen.yawn = Math.max(seen.yawn, p.talk);
      seen.left = Math.max(seen.left, p.roll);
      seen.right = Math.min(seen.right, p.roll);
      seen.bend = Math.max(seen.bend, p.lean);
      seen.up = Math.max(seen.up, p.y);
      await Promise.resolve();
    }
    expect(done).toBe(true);
    expect(seen.arms).toBeGreaterThan(0.9);
    expect(seen.yawn).toBeGreaterThan(0.5);
    expect(seen.left).toBeGreaterThan(0.2);
    expect(seen.right).toBeLessThan(-0.2);
    expect(seen.bend).toBeGreaterThan(0.35);
    expect(seen.up).toBeGreaterThan(0.1);
  });

  it("lieDown tips Koda onto the bed, sleep shuts the eyes, and getUp gets off again", async () => {
    const koda = createActor({ x: 0.4, y: 0, z: 0 }, Math.PI / 2);
    let lying = false;
    void koda.lieDown({ x: 0, y: 0.5, z: 0 }).then(() => (lying = true));
    for (let i = 0; i < 120 && !lying; i++) {
      koda.step(STEP);
      await Promise.resolve();
    }
    expect(lying).toBe(true);
    koda.sleep(true);
    const asleep = koda.step(STEP);
    expect(asleep.lie).toBeCloseTo(1, 1);
    expect(asleep.sit).toBe(0);
    expect(asleep.asleep).toBe(true);
    expect(asleep.blink).toBe(1);
    expect(asleep.y).toBeGreaterThan(0.5);
    let up = false;
    void koda.getUp().then(() => (up = true));
    for (let i = 0; i < 120 && !up; i++) {
      koda.step(STEP);
      await Promise.resolve();
    }
    expect(up).toBe(true);
    const stood = koda.step(STEP);
    expect(stood.lie).toBeLessThan(0.05);
    expect(stood.x).toBeCloseTo(0.4, 1); // back out where Koda stood, not standing in the bed
    expect(stood.asleep).toBe(false);
  });

  it("never walks through a solid: it slides round it, and stops when pushing straight into it", async () => {
    const koda = createActor({ x: 0, y: 0, z: 0 }, 0);
    koda.solids([{ x: 0, z: 2, w: 3, d: 0.4 }], { radius: 0.25 }); // a wall across the way
    let done = false;
    void koda.walkTo({ x: 0, y: 0, z: 4 }).then(() => (done = true));
    for (let i = 0; i < 400 && !done; i++) {
      const p = koda.step(STEP);
      expect(p.z).toBeLessThan(2 - 0.2 - 0.25 + 0.01); // never into the wall
      await Promise.resolve();
    }
    expect(done).toBe(true); // blocked: the walk ended against the wall
    expect(koda.step(STEP).z).toBeCloseTo(1.55, 1);
  });

  it("ghost lets Koda through for a doorway", () => {
    const koda = createActor({ x: 0, y: 0, z: 0 }, 0);
    koda.solids([{ x: 0, z: 1, r: 0.3 }]);
    koda.ghost(true);
    void koda.walkTo({ x: 0, y: 0, z: 2 });
    for (let i = 0; i < 300; i++) koda.step(STEP);
    expect(koda.step(STEP).z).toBeCloseTo(2, 1);
  });

  it("sleep does nothing unless Koda is lying down", () => {
    const koda = createActor();
    koda.sleep(true);
    expect(koda.step(STEP).asleep).toBe(false);
  });

  it("a walk from a seat stands up first", () => {
    const koda = createActor({ x: 0, y: 0, z: 0 }, 0);
    void koda.sitDown({ x: 0, y: 0.45, z: 0 });
    play(koda, 1);
    void koda.walkTo({ x: 1, y: 0, z: 0 });
    const frames = play(koda, 2);
    expect(frames.at(-1)!.sit).toBe(0);
    expect(frames.at(-1)!.x).toBeCloseTo(1, 1);
  });
});

it("changes between walking and running mid-route and settles at the original destination", async () => {
  const actor = createActor(undefined, 0, "planted");
  const trip = actor.walkPath([{ x: 0, y: 0, z: 6 }], 1.1);
  const walk = play(actor, 0.7);
  actor.setRunning(true);
  const run = play(actor, 0.9);
  expect(run.at(-1)!.speed).toBeGreaterThan(walk.at(-1)!.speed * 1.8);
  expect(Math.max(...run.map(p => p.bob))).toBeGreaterThan(0.1);
  expect(Math.max(...run.map(p => p.swing ?? 0))).toBeGreaterThan(1.2);
  actor.setRunning(false);
  const finish = play(actor, 5);
  await trip;
  expect(finish.at(-1)).toMatchObject({ z: 6, speed: 0, bob: 0 });
});

it("droops, takes one silent breath and reopens the eyes without hopping", async () => {
  const actor = createActor();
  const done = actor.yawn();
  const frames = play(actor, 3.5);
  await done;
  expect(frames[35].blink).toBeGreaterThan(0.4);
  expect(frames[35].yawn).toBeLessThan(0.1);
  expect(frames[95]).toMatchObject({ yawn: 1, blink: 1, talk: 0 });
  expect(frames[95].nod).toBeLessThan(0);
  expect(frames[150]).toMatchObject({ yawn: 0, blink: 0.56 });
  expect(frames.every(p => p.y === 0 && !p.asleep)).toBe(true);
  expect(actor.pose()).toMatchObject({ blink: 0, yawn: 0 });
});

it("releases the yawn when a child interrupts", async () => {
  const actor = createActor();
  const done = actor.yawn();
  play(actor, 1.5);
  actor.idle(true);
  await done;
  expect(actor.step(STEP)).toMatchObject({ yawn: 0, blink: 0 });
});

it("reports an instant placement before the next frame without mutating prior poses", () => {
  const actor = createActor();
  const before = actor.pose();
  actor.place({ x: 12, y: 1, z: -5 }, Math.PI);
  expect(actor.pose()).toMatchObject({ x: 12, y: 1, z: -5, yaw: Math.PI, speed: 0 });
  expect(before.x).not.toBe(12);
});
