/**
 * Scene scripts: short scripted moments as a list of steps, played in order.
 * Steps name things ("koda", "duck-2", "bank-2") instead of holding them, so a
 * script is plain JSON a studio can write. A new question, Skip or leaving the
 * screen cancels a script cleanly: running reactions jump to their end.
 */
import type { Object3D } from "three";
import { GRAVITY, type Vec3 } from "../physics";
import type { Actor, ActorMove } from "../avatar/actor";
import type { MotionRecipe } from "../motion/recipes";
import type { Motions } from "../motion/motions";
import type { Reaction, Reactions } from "../motion/reactions";

/** A spot: a named thing (its position) or coordinates, optionally nudged by `offset`. */
export type Target = string | Vec3;

type Placed = { to?: Target; offset?: Partial<Vec3> };

/** Reactions whose `to` may be a name as well as coordinates. */
export type ScriptReaction =
  | Exclude<Reaction, { move: "hopTo" } | { move: "roll" } | { move: "dropInto" } | { move: "followPath" }>
  | (Omit<Extract<Reaction, { move: "hopTo" }>, "to"> & { to: Target; offset?: Partial<Vec3> })
  | (Omit<Extract<Reaction, { move: "roll" }>, "to"> & { to: Target; offset?: Partial<Vec3> })
  | (Extract<Reaction, { move: "dropInto" }> & { into: string })
  | (Omit<Extract<Reaction, { move: "followPath" }>, "points"> & { points: Target[] });

export type Step =
  /** A standard move by an actor (default "koda"). */
  | ({ act: ActorMove; who?: string; height?: number; seconds?: number; on?: boolean; yaw?: number | null; speed?: number } & Placed)
  /** A one-off reaction by a named thing. */
  | { react: string; do: ScriptReaction }
  /** Start (or with `stop`, end) an always-on motion on a named thing. */
  | { motion: string; add?: MotionRecipe; stop?: boolean }
  /** Show or hide a named thing (`pop: true` springs it in). */
  | { show: string; pop?: boolean }
  | { hide: string }
  /** A named effect the place offers ("ripple", "splash", "dust", "confetti"…) at a spot. */
  | { effect: string; at: Target; offset?: Partial<Vec3>; strength?: number }
  /** A place-defined action ("markBadge"…) with plain arguments. */
  | { run: string; args?: Record<string, unknown> }
  | { say: string }
  | { sound: string }
  | { wait: number }
  /** Fly the child's view to a spot. */
  | { camera: Target; zoom?: number }
  /** Steps that play at the same time; the group ends when all have. */
  | { together: Step[] }
  /** Steps one after another (inside a `together`, e.g. "wait 0.3, then hop"). */
  | { sequence: Step[] };

export interface ScriptEnv {
  /** Named things (ducks, banks, stones…). */
  names: ReadonlyMap<string, Object3D>;
  /** Named actors; "koda" is the usual one. */
  actors: ReadonlyMap<string, Actor>;
  /** The space the actors and coordinates live in (the place's root); default world. */
  space?: Object3D;
  motions?: Motions;
  reactions?: Reactions;
  effects?: Record<string, (at: Vec3, strength?: number) => void>;
  actions?: Record<string, (args: Record<string, unknown>) => void | Promise<void>>;
  say?: (line: string) => Promise<void>;
  sound?: (name: string) => void;
  view?: { flyTo(target: Vec3, zoom: number): void };
  /** False under reduced motion: moves land at once, waits are skipped; speech still plays. */
  motion: boolean;
  /** Called for a step that names something unknown: the step is skipped. */
  onProblem?: (message: string) => void;
}

export type ScriptResult = "done" | "cancelled";

export interface ScriptPlayer {
  play(steps: readonly Step[]): Promise<ScriptResult>;
  /** Stop every script now; reactions they started jump to their end. */
  cancel(): void;
  /** Advance waits. The place calls this every frame. */
  update(dt: number): void;
  readonly playing: boolean;
}

/** Moves that resolve when the move is over (the others are instant or switches). */
const ASYNC = new Set<ActorMove>(["walkTo", "runTo", "hopTo", "sitDown", "lieDown", "standUp", "getUp", "face", "lookAt", "nod", "oops", "yay", "cheer", "waveHello", "spin", "dance", "wakeStretch", "yawn"]);

export function createScriptPlayer(env: ScriptEnv): ScriptPlayer {
  let generation = 0;
  let active = 0;
  const waits = new Set<{ left: number; done: () => void }>();
  const touched = new Set<Object3D>();
  const problem = (m: string) => (env.onProblem ?? ((msg: string) => console.warn(`[script] ${msg}`)))(m);

  const resolve = (target: Target, offset?: Partial<Vec3>): Vec3 | null => {
    let p: Vec3;
    if (typeof target === "string") {
      const node = env.names.get(target) ?? (env.actors.has(target) ? null : undefined);
      if (node === undefined) {
        problem(`unknown name "${target}"`);
        return null;
      }
      if (node === null) {
        const actor = env.actors.get(target)!.pose();
        p = { x: actor.x, y: actor.y, z: actor.z };
      } else {
        const v = node.getWorldPosition(node.position.clone());
        if (env.space) env.space.worldToLocal(v);
        p = { x: v.x, y: v.y, z: v.z };
      }
    } else p = { ...target };
    return { x: p.x + (offset?.x ?? 0), y: p.y + (offset?.y ?? 0), z: p.z + (offset?.z ?? 0) };
  };

  const wait = (seconds: number) =>
    new Promise<void>((done) => {
      if (seconds <= 0) return done();
      waits.add({ left: seconds, done });
    });

  const thing = (name: string) => {
    const node = env.names.get(name);
    if (!node) problem(`unknown name "${name}"`);
    return node;
  };

  async function act(step: Extract<Step, { act: ActorMove }>) {
    const who = step.who ?? "koda";
    const actor = env.actors.get(who);
    if (!actor) return problem(`unknown actor "${who}"`);
    const needsSpot = step.act === "walkTo" || step.act === "runTo" || step.act === "hopTo" || step.act === "lookAt" || step.act === "sitDown" || step.act === "lieDown";
    const spot = needsSpot ? (step.to === undefined ? null : resolve(step.to, step.offset)) : null;
    if (needsSpot && !spot) return step.to === undefined ? problem(`${step.act} needs "to"`) : undefined;
    if (!env.motion) {
      // Reduced motion: be there at once, keep switches, skip shows.
      if (step.act === "sitDown") return void actor.sitDown(spot!);
      if (step.act === "lieDown") return void actor.lieDown(spot!);
      if (step.act === "standUp") return void actor.standUp();
      if (spot && step.act !== "lookAt") actor.place(spot);
      else if (spot) void actor.lookAt(spot);
      if (step.act === "talk") actor.talk(step.on ?? true);
      if (step.act === "point") actor.point(step.on ?? true);
      if (step.act === "restFacing") actor.restFacing(step.yaw ?? null);
      if (step.act === "face" && typeof step.yaw === "number") actor.place(actor.pose(), step.yaw);
      return;
    }
    switch (step.act) {
      case "walkTo":
        return actor.walkTo(spot!, step.speed);
      case "runTo":
        return actor.runTo(spot!);
      case "hopTo":
        return actor.hopTo(spot!, step.height);
      case "sitDown":
        return actor.sitDown(spot!);
      case "lieDown":
        return actor.lieDown(spot!);
      case "lookAt":
        return actor.lookAt(spot!);
      case "face":
        return actor.face(step.yaw ?? 0);
      case "restFacing":
        return actor.restFacing(step.yaw ?? null);
      case "talk":
        return actor.talk(step.on ?? true);
      case "point":
        return actor.point(step.on ?? true);
      case "think":
        return actor.think(step.seconds);
      case "run":
        return actor.run(step.speed ?? 2.6);
      case "jump":
        // `height` (scene units) sets a small hop; none = the standard jump.
        actor.jump(step.height ? Math.sqrt(2 * GRAVITY * step.height) : undefined);
        return;
      case "cheer":
        return actor.cheer(step.seconds);
      case "waveHello":
        return actor.waveHello(step.seconds);
      case "dance":
        return actor.dance(step.seconds);
      default: {
        const move = actor[step.act] as () => unknown;
        const out = move.call(actor);
        if (ASYNC.has(step.act)) await out;
      }
    }
  }

  async function react(step: Extract<Step, { react: string }>) {
    const node = thing(step.react);
    if (!node || !env.reactions) return;
    const d = step.do;
    let reaction: Reaction;
    if (d.move === "hopTo" || d.move === "roll") {
      const to = resolve(d.to, d.offset);
      if (!to) return;
      const { offset: _offset, ...rest } = d;
      reaction = { ...rest, to } as Reaction;
    } else if (d.move === "followPath") {
      const points = d.points.map((p) => resolve(p));
      if (points.some((p) => !p)) return;
      reaction = { ...d, points: points as Vec3[] };
    } else if (d.move === "dropInto") {
      const into = thing(d.into);
      if (!into) return;
      touched.add(node);
      await env.reactions.react(node, { move: "dropInto", seconds: d.seconds }, { into });
      return;
    } else reaction = d;
    touched.add(node);
    await env.reactions.react(node, reaction);
  }

  async function run(step: Step, gen: number): Promise<void> {
    if (gen !== generation) return;
    if ("together" in step) {
      await Promise.all(step.together.map((s) => run(s, gen)));
      return;
    }
    if ("sequence" in step) {
      for (const s of step.sequence) {
        if (gen !== generation) return;
        await run(s, gen);
      }
      return;
    }
    if ("act" in step) return act(step);
    if ("react" in step) return react(step);
    if ("motion" in step) {
      const node = thing(step.motion);
      if (!node || !env.motions) return;
      if (step.stop) env.motions.remove(node);
      if (step.add) env.motions.add(node, step.add);
      return;
    }
    if ("show" in step) {
      const node = thing(step.show);
      if (!node) return;
      node.visible = true;
      if (step.pop && env.reactions) {
        touched.add(node);
        await env.reactions.react(node, { move: "pop" });
      }
      return;
    }
    if ("hide" in step) {
      const node = thing(step.hide);
      if (node) node.visible = false;
      return;
    }
    if ("effect" in step) {
      const fx = env.effects?.[step.effect];
      if (!fx) return problem(`unknown effect "${step.effect}"`);
      const at = resolve(step.at, step.offset);
      if (at) fx(at, step.strength);
      return;
    }
    if ("run" in step) {
      const action = env.actions?.[step.run];
      if (!action) return problem(`unknown action "${step.run}"`);
      await action(step.args ?? {});
      return;
    }
    if ("say" in step) {
      await env.say?.(step.say);
      return;
    }
    if ("sound" in step) {
      env.sound?.(step.sound);
      return;
    }
    if ("wait" in step) {
      if (env.motion) await wait(step.wait);
      return;
    }
    if ("camera" in step) {
      const at = resolve(step.camera);
      if (at) env.view?.flyTo(at, step.zoom ?? 1.6);
      return;
    }
    problem(`unknown step ${JSON.stringify(step)}`);
  }

  /** Promises waiting on the current generation; cancel settles them all at once. */
  const cancellers = new Set<() => void>();

  return {
    async play(steps) {
      const gen = generation;
      active += 1;
      let stop: () => void = () => {};
      const cancelled = new Promise<"cancelled">((done) => {
        stop = () => done("cancelled");
        cancellers.add(stop);
      });
      try {
        for (const step of steps) {
          if (gen !== generation) return "cancelled";
          const first = await Promise.race([run(step, gen).then(() => "next" as const), cancelled]);
          if (first === "cancelled") return "cancelled";
        }
        return gen === generation ? "done" : "cancelled";
      } finally {
        cancellers.delete(stop);
        active -= 1;
      }
    },
    cancel() {
      generation += 1;
      for (const w of waits) w.done();
      waits.clear();
      for (const node of touched) env.reactions?.finish(node);
      touched.clear();
      for (const c of [...cancellers]) c();
      cancellers.clear();
    },
    update(dt) {
      for (const w of [...waits]) {
        w.left -= dt;
        if (w.left <= 0) {
          waits.delete(w);
          w.done();
        }
      }
    },
    get playing() {
      return active > 0;
    },
  };
}
