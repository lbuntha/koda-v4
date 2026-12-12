import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { createActor } from "../avatar/actor";
import { createMotions } from "../motion/motions";
import { createReactions } from "../motion/reactions";
import { createScriptPlayer, type ScriptEnv, type Step } from "./script";

function stage(motion = true, extra: Partial<ScriptEnv> = {}) {
  const root = new THREE.Group();
  const duck = new THREE.Object3D();
  duck.position.set(1, 0, 0);
  const bank = new THREE.Object3D();
  bank.position.set(2, 0.2, -1);
  root.add(duck, bank);
  const koda = createActor({ x: 0, y: 0, z: 0 });
  const motions = createMotions(motion);
  const reactions = createReactions(THREE, motions, motion);
  const log: string[] = [];
  const player = createScriptPlayer({
    names: new Map([
      ["duck", duck],
      ["bank", bank],
    ]),
    actors: new Map([["koda", koda]]),
    space: root,
    motions,
    reactions,
    motion,
    say: async (line) => void log.push(`say ${line}`),
    sound: (name) => log.push(`sound ${name}`),
    effects: { ripple: (at) => log.push(`ripple ${at.x},${at.z}`) },
    actions: { mark: (args) => void log.push(`mark ${String(args.n)}`) },
    onProblem: (m) => log.push(`problem ${m}`),
    ...extra,
  });
  const tick = async (seconds: number) => {
    for (let i = 0; i < Math.round(seconds / 0.016); i++) {
      koda.step(0.016);
      motions.update(0.016);
      reactions.update(0.016);
      player.update(0.016);
      await Promise.resolve();
    }
  };
  return { root, duck, bank, koda, player, log, tick };
}

describe("scene scripts", () => {
  it("plays steps in order, with names resolved to spots", async () => {
    const s = stage();
    const steps: Step[] = [
      { act: "walkTo", to: "duck", offset: { x: -0.4 } },
      { react: "duck", do: { move: "hopTo", to: "bank" } },
      { effect: "ripple", at: "bank" },
      { say: "one" },
      { run: "mark", args: { n: 1 } },
    ];
    let result = "";
    void s.player.play(steps).then((r) => (result = r));
    await s.tick(6);
    expect(result).toBe("done");
    expect(s.koda.pose().x).toBeCloseTo(0.6, 1);
    expect(s.duck.position.toArray()).toEqual([2, 0.2, -1]);
    expect(s.log).toEqual(["ripple 2,-1", "say one", "mark 1"]);
  });

  it("plays a together group at the same time", async () => {
    const s = stage();
    let result = "";
    void s.player.play([{ together: [{ wait: 0.5 }, { react: "duck", do: { move: "hop" } }] }, { sound: "pop" }]).then((r) => (result = r));
    await s.tick(0.3);
    expect(s.duck.position.y).toBeGreaterThan(0); // hop already going while the wait runs
    expect(s.log).toEqual([]);
    await s.tick(1);
    expect(result).toBe("done");
    expect(s.log).toEqual(["sound pop"]);
  });

  it("plays a sequence one after another inside a together group", async () => {
    const s = stage();
    const p = s.player.play([
      {
        together: [
          { sequence: [{ wait: 0.5 }, { sound: "late" }] },
          { sequence: [{ wait: 0.1 }, { sound: "early" }] },
        ],
      },
    ]);
    await s.tick(0.3);
    expect(s.log).toEqual(["sound early"]);
    await s.tick(0.4);
    await p;
    expect(s.log).toEqual(["sound early", "sound late"]);
  });

  it("waits the time asked for, on the frame clock", async () => {
    const s = stage();
    const p = s.player.play([{ wait: 1 }, { sound: "hop" }]);
    await s.tick(0.9);
    expect(s.log).toEqual([]);
    await s.tick(0.2);
    await p;
    expect(s.log).toEqual(["sound hop"]);
  });

  it("cancel stops the script and lands its reactions: nothing left half done", async () => {
    const s = stage();
    let result = "";
    void s.player.play([{ react: "duck", do: { move: "hopTo", to: "bank" } }, { say: "never" }]).then((r) => (result = r));
    await s.tick(0.1);
    expect(s.player.playing).toBe(true);
    s.player.cancel();
    await s.tick(0.1);
    expect(result).toBe("cancelled");
    expect(s.duck.position.toArray()).toEqual([2, 0.2, -1]);
    expect(s.log).not.toContain("say never");
    expect(s.player.playing).toBe(false);
  });

  it("can play again after a cancel", async () => {
    const s = stage();
    void s.player.play([{ wait: 5 }]);
    s.player.cancel();
    const r = s.player.play([{ sound: "pop" }]);
    await s.tick(0.05);
    expect(await r).toBe("done");
  });

  it("is quick under reduced motion: lands at once, still speaks", async () => {
    const s = stage(false);
    const r = await s.player.play([{ act: "walkTo", to: "bank" }, { wait: 3 }, { react: "duck", do: { move: "hopTo", to: "bank" } }, { say: "two" }]);
    expect(r).toBe("done");
    s.koda.step(0.016); // the actor reports its new spot on its next frame
    expect(s.koda.pose().x).toBeCloseTo(2);
    expect(s.duck.position.x).toBe(2);
    expect(s.log).toEqual(["say two"]);
  });

  it("skips a step that names something unknown, and says so", async () => {
    const s = stage();
    const p = s.player.play([{ react: "ghost", do: { move: "hop" } }, { effect: "fireworks", at: "duck" }, { sound: "pop" }]);
    await s.tick(0.05);
    expect(await p).toBe("done");
    expect(s.log).toEqual(['problem unknown name "ghost"', 'problem unknown effect "fireworks"', "sound pop"]);
  });

  it("starts and stops always-on motions, shows and hides things", async () => {
    const s = stage();
    const p = s.player.play([{ motion: "duck", add: { motion: "bob", amount: 0.1 } }, { hide: "bank" }, { show: "bank", pop: true }]);
    await s.tick(2);
    expect(await p).toBe("done");
    expect(s.duck.position.y).not.toBe(0);
    expect(s.bank.visible).toBe(true);
    expect(s.bank.scale.x).toBeCloseTo(1, 2);
    void s.player.play([{ motion: "duck", stop: true }]);
    await s.tick(0.05);
    expect(s.duck.position.y).toBe(0);
  });

  it("is plain data: a script survives JSON", () => {
    const steps: Step[] = [{ together: [{ act: "point", on: true }, { react: "duck", do: { move: "followPath", points: ["bank", { x: 0, y: 0, z: 0 }], hop: 0.3 } }] }];
    expect(JSON.parse(JSON.stringify(steps))).toEqual(steps);
  });
});
