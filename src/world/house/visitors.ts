import type { Group } from "three";
import type { HouseRoomId } from "../../lib/houseParts";
import { looksLike } from "../../lib/kodaAvatarIds";
import type { CityAppearance } from "../../lib/presence/types";
import { goThroughDoor, walkAround, type ActivityEnv } from "../../skills/kit/world3d/activities/activities";
import { createActor, type Actor } from "../../skills/kit/world3d/avatar/actor";
import { disposeTree } from "../../skills/kit/world3d/avatar/loadAvatar";
import { walkPace } from "../../skills/kit/world3d/avatar/walk";
import type { Door } from "../../skills/kit/world3d/props/door";
import { friendAvatar } from "../city/friendAvatar";

/** The two things friends can say to each other in a house: no words, so nothing unkind. */
export type HouseAct = { n: number; kind: "wave" | "dance" };

/** Another real child in this house: a guest, or (in a friend's house) the one who lives there. */
export interface HouseVisitor {
  id: string;
  appearance?: CityAppearance;
  /** `door`: knocking. `garden`: at home, outside. Otherwise the room they are in. */
  at: "door" | "garden" | HouseRoomId;
  act?: HouseAct | null;
}

/** What the house tells the people in it: where its floors and front door are now. */
export interface HousePlan {
  /** Where a room's floor is, in the street's own measure; null = the garden. */
  floor(room: HouseRoomId | null): { x: number; y: number };
  /** The ground's height on the steps. */
  step(x: number, z: number): number;
  door(): Door | null;
  /** Where the steps begin. */
  foot(): { x: number; z: number };
  /** The front is swung open: nobody can use a door that is not there. */
  open(): boolean;
}

/** Where each guest stands, so nobody stands in somebody else. */
const BESIDE = [1.05, -1, 0.5];

interface Someone {
  actor: Actor;
  stage: Group;
  figure: Group;
  look: ReturnType<typeof friendAvatar>;
  at: HouseVisitor["at"];
  /** The floor they are standing on now (they change it when they arrive, not when they set off). */
  on: HouseRoomId | null;
  trip: number;
  act: number;
  slot: number;
}

export function createVisitors(three: typeof import("three"), root: Group, plan: HousePlan, motion: boolean) {
  const people = new Map<string, Someone>();

  const settleOn = (p: Someone, room: HouseRoomId | null) => {
    p.on = room;
    const f = plan.floor(room);
    p.stage.position.set(f.x, f.y, 0);
  };
  const spotFor = (p: Someone, at: HouseVisitor["at"]) => {
    const beside = BESIDE[p.slot % BESIDE.length];
    if (at !== "door" && at !== "garden") return { x: beside, y: 0, z: 1 };
    const foot = plan.foot();
    return at === "door" ? { x: foot.x + 0.25 + beside * 0.7, y: 0, z: foot.z + 0.5 } : { x: foot.x - 1.5, y: 0, z: foot.z + 0.6 };
  };
  const go = async (p: Someone, to: HouseVisitor["at"]) => {
    const mine = ++p.trip;
    const live = () => mine === p.trip;
    const env: ActivityEnv = { actor: p.actor, motion, space: p.stage, obstacles: [], pace: walkPace, live, who: `friend-${p.slot}` };
    const room = to === "door" || to === "garden" ? null : to;
    p.at = to;
    p.actor.restFacing(null);
    const door = plan.door();
    if (room && p.on === null && motion && door && !plan.open()) {
      /* Let in: through the front door, like Koda. */
      await walkAround(env, { ...plan.foot(), y: 0, z: plan.foot().z + 0.3 });
      if (!live()) return;
      await goThroughDoor(env, door);
      if (!live()) return;
    }
    if (room !== p.on || !motion) {
      settleOn(p, room);
      p.actor.place(spotFor(p, to), 0);
    } else await walkAround(env, spotFor(p, to));
    if (!live()) return;
    p.actor.restFacing(0);
    if (motion) p.actor.jump();
  };
  const remove = (id: string, p: Someone) => {
    p.trip += 1;
    p.look.clear();
    disposeTree(p.figure);
    root.remove(p.stage);
    people.delete(id);
  };

  return {
    /** Who is here now. New ones come along the pavement; ones who left are gone. */
    set(list: readonly HouseVisitor[]) {
      for (const [id, p] of [...people]) if (!list.some((v) => v.id === id)) remove(id, p);
      for (const v of list) {
        let p = people.get(v.id);
        const isNew = !p;
        if (!p) {
          const stage = new three.Group();
          root.add(stage);
          /* A plain figure until their own Koda has loaded. */
          const figure = new three.Group();
          const body = new three.Mesh(new three.CapsuleGeometry(0.25, 0.7, 4, 10), new three.MeshStandardMaterial({ color: "#a78bfa", roughness: 0.8 }));
          body.position.y = 0.6;
          figure.add(body);
          stage.add(figure);
          const slot = [0, 1, 2].find((n) => ![...people.values()].some((q) => q.slot === n)) ?? 0;
          p = { actor: createActor({ x: 0, y: 0, z: 0 }, 0, "planted", { expressive: motion }), stage, figure, look: friendAvatar(three, stage, figure), at: v.at, on: null, trip: 0, act: v.act?.n ?? 0, slot };
          people.set(v.id, p);
        }
        p.look.dress(v.appearance ?? { avatar: looksLike(v.id), items: [] });
        if (isNew) {
          const room = v.at === "door" || v.at === "garden" ? null : v.at;
          settleOn(p, room);
          /* A friend at the door walks up from the pavement; anyone else was here before us. */
          if (v.at === "door" && motion) p.actor.place({ x: plan.foot().x + 4.5, y: 0, z: plan.foot().z + 3 }, -Math.PI / 2);
          else p.actor.place(spotFor(p, v.at), 0);
          if (v.at === "door") void go(p, v.at);
        } else if (p.at !== v.at) void go(p, v.at);
        if (v.act && v.act.n !== p.act) {
          p.act = v.act.n;
          if (motion) void (v.act.kind === "dance" ? p.actor.dance(3) : p.actor.waveHello(1.8));
        }
      }
    },
    /** The house was drawn again (stilts, another style): stand on its new floors. */
    refloor() {
      for (const p of people.values()) settleOn(p, p.on);
    },
    update(dt: number) {
      for (const p of people.values()) {
        const pose = p.actor.step(dt);
        if (p.on === null) p.stage.position.y = plan.floor(null).y + plan.step(pose.x, pose.z);
        p.figure.position.set(pose.x, pose.y, pose.z);
        p.figure.rotation.y = pose.yaw;
        p.look.draw(pose);
      }
    },
    dispose() {
      for (const [id, p] of [...people]) remove(id, p);
    },
  };
}
