import type { Object3D } from "three";
import type { Vec3 } from "../physics";

/** Koda's glasses: one group on the head (built in avatar/accessories). */
export const GLASSES = "koda-glasses";
/** Koda's cap: one group on the head (built in avatar/accessories). */
export const CAP = "koda-cap";

/** Koda's school bag: one group on the back (built in avatar/hairAndBags). */
export const BAG = "koda-bag";

/** Where a thing taken off is put down: a spot in `space` (its middle), turned by `yaw`. */
export interface PutDown {
  space: Object3D;
  at: Vec3;
  yaw?: number;
}

/**
 * Things Koda wears that come off and go back on (glasses before bed, a hat
 * at the door): a kit tool any place can use. Taken off, a thing floats from
 * Koda to where it is put down (a desk, a shelf) and stays there; put on, it
 * floats back to where it was worn. Data in, no scene of its own.
 */
export interface Wearables {
  /** The named thing Koda has on now, if any (glasses only when the outfit has them). */
  worn(name: string): Object3D | undefined;
  /** It is off, put down somewhere. */
  isOff(name: string): boolean;
  /** Take it off and put it down. Resolves once it rests there (false: nothing to take off). */
  takeOff(name: string, put: PutDown): Promise<boolean>;
  /** Put it back on. Resolves once it is on (false: it was not off). */
  putOn(name: string): Promise<boolean>;
  /** Koda's body was swapped (new outfit): anything off stays off (the new one goes where the old one was). */
  bodyChanged(): void;
  update(dt: number): void;
  /** Leaving the place: everything goes straight back on (Koda never leaves the glasses behind). */
  dispose(): void;
}

const TRIP = 0.7;

export function createWearables(three: typeof import("three"), avatar: Object3D, motion: boolean): Wearables {
  interface Off {
    item: Object3D;
    /** Where it is worn: its parent on the body and its place there. */
    home: { parent: Object3D; position: import("three").Vector3; quaternion: import("three").Quaternion; scale: import("three").Vector3 };
    put: PutDown;
    /** Resting spot and turn in put.space. */
    rest: { position: import("three").Vector3; quaternion: import("three").Quaternion };
    /** A float under way: 0..1, which way, and the done callback. */
    trip?: { t: number; to: "down" | "on"; from: { position: import("three").Vector3; quaternion: import("three").Quaternion }; done(ok: boolean): void };
  }
  const off = new Map<string, Off>();

  /** On the body (not one already put down). */
  const wornNow = (name: string) => {
    const item = avatar.getObjectByName(name);
    return item && !off.has(name) ? item : undefined;
  };

  /** Rest spot: `at` lifted so the thing sits on the surface, not in it. */
  const restFor = (item: Object3D, put: PutDown) => {
    const quaternion = new three.Quaternion().setFromAxisAngle(new three.Vector3(0, 1, 0), put.yaw ?? 0);
    const parent = item.parent;
    const keep = { position: item.position.clone(), quaternion: item.quaternion.clone(), scale: item.scale.clone() };
    /* Measure it as it will rest: turned that way, in that space. */
    put.space.attach(item);
    item.quaternion.copy(quaternion);
    item.updateMatrixWorld(true);
    const box = new three.Box3().setFromObject(item);
    const size = box.getSize(new three.Vector3());
    const centre = box.getCenter(new three.Vector3());
    put.space.worldToLocal(centre);
    const lift = item.position.y - (centre.y - size.y / 2);
    /* Back where it was, exactly. */
    if (parent) parent.add(item);
    item.position.copy(keep.position);
    item.quaternion.copy(keep.quaternion);
    item.scale.copy(keep.scale);
    /* The space may be scaled: `at` is in its units, as is the measured lift (near enough for a room). */
    return { position: new three.Vector3(put.at.x, put.at.y + lift, put.at.z), quaternion };
  };

  const settle = (o: Off, ok: boolean) => {
    const trip = o.trip;
    o.trip = undefined;
    trip?.done(ok);
  };

  /** Where the worn spot is right now, in the put-down space (the body moves). */
  const homeInSpace = (o: Off) => {
    const { parent, position, quaternion } = o.home;
    parent.updateMatrixWorld(true);
    const p = parent.localToWorld(position.clone());
    o.put.space.updateMatrixWorld(true);
    o.put.space.worldToLocal(p);
    const parentWorld = parent.getWorldQuaternion(new three.Quaternion());
    const spaceWorld = o.put.space.getWorldQuaternion(new three.Quaternion());
    const q = spaceWorld.invert().multiply(parentWorld).multiply(quaternion);
    return { position: p, quaternion: q };
  };

  const wearAgain = (o: Off, name: string) => {
    const { parent, position, quaternion, scale } = o.home;
    parent.add(o.item);
    o.item.position.copy(position);
    o.item.quaternion.copy(quaternion);
    o.item.scale.copy(scale);
    off.delete(name);
  };

  const removeTree = (item: Object3D) => {
    item.removeFromParent();
    item.traverse((n) => {
      const mesh = n as import("three").Mesh;
      mesh.geometry?.dispose?.();
    });
  };

  return {
    worn: wornNow,
    isOff: (name) => off.has(name),
    takeOff(name, put) {
      const item = wornNow(name);
      if (!item?.parent) return Promise.resolve(false);
      const home = { parent: item.parent, position: item.position.clone(), quaternion: item.quaternion.clone(), scale: item.scale.clone() };
      const rest = restFor(item, put);
      put.space.attach(item);
      const o: Off = { item, home, put, rest };
      off.set(name, o);
      if (!motion) {
        item.position.copy(rest.position);
        item.quaternion.copy(rest.quaternion);
        return Promise.resolve(true);
      }
      return new Promise<boolean>((done) => {
        o.trip = { t: 0, to: "down", from: { position: item.position.clone(), quaternion: item.quaternion.clone() }, done };
      });
    },
    putOn(name) {
      const o = off.get(name);
      if (!o) return Promise.resolve(false);
      if (o.trip?.to === "on") {
        const ahead = o.trip;
        return new Promise<boolean>((done) => {
          const before = ahead.done;
          ahead.done = (ok) => (before(ok), done(ok));
        });
      }
      settle(o, false);
      if (!motion) {
        wearAgain(o, name);
        return Promise.resolve(true);
      }
      return new Promise<boolean>((done) => {
        o.trip = { t: 0, to: "on", from: { position: o.item.position.clone(), quaternion: o.item.quaternion.clone() }, done };
      });
    },
    bodyChanged() {
      for (const [name, o] of [...off]) {
        const fresh = avatar.getObjectByName(name);
        const busy = o.trip;
        o.trip = undefined;
        if (!fresh || fresh === o.item) {
          /* The new outfit has none: the one put down goes too. */
          if (!fresh) {
            removeTree(o.item);
            off.delete(name);
          }
          busy?.done(false);
          continue;
        }
        /* The new body's own goes where the old one was put; the old one goes. */
        removeTree(o.item);
        off.delete(name);
        const home = { parent: fresh.parent!, position: fresh.position.clone(), quaternion: fresh.quaternion.clone(), scale: fresh.scale.clone() };
        const rest = restFor(fresh, o.put);
        o.put.space.attach(fresh);
        fresh.position.copy(rest.position);
        fresh.quaternion.copy(rest.quaternion);
        off.set(name, { item: fresh, home, put: o.put, rest });
        busy?.done(false);
      }
    },
    update(dt) {
      for (const [name, o] of [...off]) {
        const trip = o.trip;
        if (!trip) continue;
        trip.t = Math.min(1, trip.t + dt / TRIP);
        const e = trip.t * trip.t * (3 - 2 * trip.t);
        const to = trip.to === "down" ? o.rest : homeInSpace(o);
        o.item.position.lerpVectors(trip.from.position, to.position, e);
        /* A little arc up and over, as a hand would carry it. */
        o.item.position.y += Math.sin(Math.PI * trip.t) * 0.18;
        o.item.quaternion.slerpQuaternions(trip.from.quaternion, to.quaternion, e);
        if (trip.t < 1) continue;
        if (trip.to === "on") wearAgain(o, name);
        settle(o, true);
      }
    },
    dispose() {
      for (const [name, o] of [...off]) {
        settle(o, false);
        wearAgain(o, name);
      }
    },
  };
}
