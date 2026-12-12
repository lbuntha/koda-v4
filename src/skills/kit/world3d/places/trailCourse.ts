/** The trail runs from `start` to `end` along −z; Koda covers it at `speed` units a second. */
export const TRAIL = { start: 4, end: -30, speed: 2.6, width: 2.4 } as const;

export type ObstacleKind = "log" | "puddle";
export interface Obstacle {
  z: number;
  kind: ObstacleKind;
}

const HEIGHT: Record<ObstacleKind, number> = { log: 0.32, puddle: 0.05 };

/** Where the obstacles lie: 4–5 of them, at least 4.5 apart, none in the first or last stretch. */
export function trailCourse(random: () => number = Math.random): Obstacle[] {
  const course: Obstacle[] = [];
  let z = TRAIL.start - 6;
  while (z > TRAIL.end + 5) {
    course.push({ z, kind: random() < 0.55 ? "log" : "puddle" });
    z -= 4.8 + random() * 1.8;
  }
  return course;
}

/** Whether Koda, this high off the ground while passing over it, gets past the obstacle. */
export function clears(kind: ObstacleKind, height: number): boolean {
  return height > HEIGHT[kind];
}
