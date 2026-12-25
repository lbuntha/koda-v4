import type { Steer, Steering } from "../avatar/actor";

/**
 * A crowd: everyone moving about one place (the child's Koda, other Kodas,
 * cars). Each walker asks the crowd how to get round the others ahead: step
 * to the side that is clearer, slow down as they get close, wait if someone
 * is right in front, and never stand inside someone else. Pure and
 * deterministic, like the actor.
 */
export interface CrowdMember {
  id: string;
  /** Where it is now (and which way, for cars and walkers). */
  at(): { x: number; z: number };
  /** How much room it takes (metres from its middle). */
  radius: number;
}

export interface Crowd {
  add(member: CrowdMember): void;
  remove(id: string): void;
  /** The steering for one member, to give its actor (`actor.steer(...)`). */
  steerFor(id: string): Steering;
  /** Anyone within `room` metres ahead of a spot, heading this way? (cars stop for people). `counts`: only these. */
  blocked(id: string, at: { x: number; z: number }, heading: { x: number; z: number }, room: number, counts?: (id: string) => boolean): boolean;
}

/** How far ahead a walker looks, in metres. */
const LOOK = 2.4;
/** Space kept between two walkers' edges. */
const SPACE = 0.25;
/** Fastest sideways step, metres a second. */
const SIDE = 1.3;
/**
 * Patience, in steering calls (about one a frame): a walker held almost still this long
 * squeezes past for a moment, as a person edges by. Without it a car waiting for a walker,
 * and walkers waiting beside it, could all wait for each other forever.
 */
const PATIENCE = 150;
const SQUEEZE = 90;
const PROGRESS = 0.3;

export function createCrowd(lookAhead: (at: { x: number; z: number }) => number = () => LOOK): Crowd {
  const members = new Map<string, CrowdMember>();
  const others = (id: string) => [...members.values()].filter((m) => m.id !== id);
  /** Per walker: where it was when its patience started, how long it has waited, how long it may squeeze by. */
  const waits = new Map<string, { x: number; z: number; held: number; squeeze: number }>();

  return {
    add(member) {
      members.set(member.id, member);
    },
    remove(id) {
      members.delete(id);
      waits.delete(id);
    },
    blocked(id, at, heading, room, counts) {
      for (const o of others(id)) {
        if (counts && !counts(o.id)) continue;
        const p = o.at();
        const ox = p.x - at.x;
        const oz = p.z - at.z;
        const ahead = ox * heading.x + oz * heading.z;
        const side = Math.abs(ox * heading.z - oz * heading.x);
        if (ahead > 0 && ahead < room && side < o.radius + 0.6) return true;
      }
      return false;
    },
    steerFor(id) {
      return (at, heading) => {
        const me = members.get(id);
        const look = lookAhead(at);
        if (!me) return null;
        const wait = waits.get(id) ?? { x: at.x, z: at.z, held: 0, squeeze: 0 };
        waits.set(id, wait);
        if (wait.squeeze > 0) {
          wait.squeeze -= 1;
          if (wait.squeeze === 0) Object.assign(wait, { x: at.x, z: at.z, held: 0 });
          return null;
        }
        if (Math.hypot(at.x - wait.x, at.z - wait.z) > PROGRESS) Object.assign(wait, { x: at.x, z: at.z, held: 0 });
        else if (++wait.held > PATIENCE) {
          wait.squeeze = SQUEEZE;
          return null;
        }
        let sideX = 0;
        let sideZ = 0;
        let keep = 1;
        for (const o of others(id)) {
          const p = o.at();
          const ox = p.x - at.x;
          const oz = p.z - at.z;
          const gap = Math.hypot(ox, oz);
          const room = me.radius + o.radius + SPACE;
          if (gap < 1e-6) continue;
          /* Too close (someone stepped into me): ease apart. */
          if (gap < room) {
            const push = (room - gap) * 3;
            sideX -= (ox / gap) * push;
            sideZ -= (oz / gap) * push;
          }
          const ahead = ox * heading.x + oz * heading.z;
          if (ahead <= 0 || ahead > look) continue;
          /* Left (+) or right (−) of my way, and how near my line. */
          const across = ox * heading.z - oz * heading.x;
          if (Math.abs(across) >= room) continue;
          const near = 1 - ahead / look;
          /* Step to the side away from them (if dead ahead, everyone keeps right, so two never dance). */
          const away = across === 0 ? 1 : across > 0 ? -1 : 1;
          const strength = SIDE * near * (1 - Math.abs(across) / room);
          sideX += heading.z * away * strength;
          sideZ += -heading.x * away * strength;
          keep = Math.min(keep, Math.max(0.15, (ahead - room * 0.6) / look + 0.35));
        }
        return sideX === 0 && sideZ === 0 && keep === 1 ? null : ({ sideX, sideZ, keep } satisfies Steer);
      };
    },
  };
}
