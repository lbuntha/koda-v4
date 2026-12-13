/**
 * Solids: what a walking body cannot pass through. A place lists them once
 * (furniture, buildings, a fountain, the walls) and the actor keeps Koda out of
 * them on every step, whatever route it was given: it slides along a wall or a
 * bed instead of walking through it, and stops if it is pushing straight into one.
 *
 * Plain shapes on the ground plane: a circle, or a box (centre, width along its
 * own x, depth along its own z, turned by `yaw` the same way a three.js group's
 * rotation.y turns it).
 */
export type Solid =
  | { x: number; z: number; r: number }
  | { x: number; z: number; w: number; d: number; yaw?: number };

/** The walkable area's edges (a room's walls). */
export interface Area {
  left: number;
  right: number;
  back: number;
  front: number;
}

/**
 * `p` moved out of every solid (and back inside `area`), for a body of `radius`.
 * `hit` says something was in the way. `from`, where the body was a moment
 * ago: a body caught inside a box goes back out the side it came in by, never
 * on through to the far side (squeezed between a tree and a wall, say).
 * Boxes are settled after circles, so nothing small pushes a body into a wall.
 */
export function pushOut(
  p: { x: number; z: number },
  radius: number,
  solids: readonly Solid[],
  area?: Area,
  from?: { x: number; z: number },
): { x: number; z: number; hit: boolean } {
  const ordered = [...solids.filter((s) => "r" in s), ...solids.filter((s) => !("r" in s))];
  let { x, z } = p;
  let hit = false;
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const s of ordered) {
      if ("r" in s) {
        const dx = x - s.x;
        const dz = z - s.z;
        const dist = Math.hypot(dx, dz);
        const need = s.r + radius;
        if (dist >= need) continue;
        const len = dist > 1e-6 ? dist : 1;
        let nx = (dist > 1e-6 ? dx : 1) / len;
        let nz = (dist > 1e-6 ? dz : 0) / len;
        /*
         * Walking straight at it (a lamp post, a tree): pushed straight back, a
         * body would never get past. Slide off to one side instead, round it.
         */
        if (from) {
          const mx = x - from.x;
          const mz = z - from.z;
          const ml = Math.hypot(mx, mz);
          if (ml > 1e-6 && (mx * nx + mz * nz) / ml < -0.85) {
            /* Round the side the path already leans to (left if dead on). */
            const side = mx * (s.z - from.z) - mz * (s.x - from.x) > 0 ? -1 : 1;
            const turn = 0.5 * side;
            const c = Math.cos(turn);
            const sn = Math.sin(turn);
            [nx, nz] = [nx * c - nz * sn, nx * sn + nz * c];
          }
        }
        x = s.x + nx * need;
        z = s.z + nz * need;
        moved = true;
        continue;
      }
      /* Into the box's own frame: undo its turn. */
      const yaw = s.yaw ?? 0;
      const c = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const wx = x - s.x;
      const wz = z - s.z;
      const lx = wx * c - wz * sn;
      const lz = wx * sn + wz * c;
      const hw = s.w / 2;
      const hd = s.d / 2;
      const cx = Math.max(-hw, Math.min(hw, lx));
      const cz = Math.max(-hd, Math.min(hd, lz));
      let ox = lx - cx;
      let oz = lz - cz;
      const dist = Math.hypot(ox, oz);
      let nx: number;
      let nz: number;
      if (dist > 1e-6) {
        if (dist >= radius) continue;
        nx = cx + (ox / dist) * radius;
        nz = cz + (oz / dist) * radius;
      } else {
        /* The centre is inside: out the side it came in by (else the nearest side). */
        let toX = hw - Math.abs(lx);
        let toZ = hd - Math.abs(lz);
        let sx = Math.sign(lx) || 1;
        let sz = Math.sign(lz) || 1;
        if (from) {
          const fx = (from.x - s.x) * c - (from.z - s.z) * sn;
          const fz = (from.x - s.x) * sn + (from.z - s.z) * c;
          const outX = Math.abs(fx) - hw;
          const outZ = Math.abs(fz) - hd;
          if (outX > -radius || outZ > -radius) {
            /* It came in across the side it was furthest outside of. */
            if (outX >= outZ) {
              sx = Math.sign(fx) || 1;
              toX = -1;
            } else {
              sz = Math.sign(fz) || 1;
              toZ = -1;
            }
          }
        }
        ox = toX < toZ ? sx : 0;
        oz = toX < toZ ? 0 : sz;
        nx = ox ? ox * (hw + radius) : lx;
        nz = oz ? oz * (hd + radius) : lz;
      }
      /* Back to the world: redo the turn. */
      x = s.x + nx * c + nz * sn;
      z = s.z - nx * sn + nz * c;
      moved = true;
    }
    if (area) {
      const ax = Math.min(area.right - radius, Math.max(area.left + radius, x));
      const az = Math.min(area.front - radius, Math.max(area.back + radius, z));
      if (ax !== x || az !== z) moved = true;
      x = ax;
      z = az;
    }
    if (!moved) break;
    hit = true;
  }
  return { x, z, hit };
}
