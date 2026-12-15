/**
 * Koda's Home: the places in the room a child can tap. Data only, so a new
 * corner (a pet bed, a music box) is one more row here plus its panel.
 *
 * Room space: x left–right, z toward the camera; the back wall is at z = -1.
 * `at` is the furniture, `stand` where Koda stands to use it (always in front
 * of it, so Koda's face stays toward the camera).
 */

export type SpotId = "wardrobe" | "characters" | "play" | "focus" | "shelf" | "bed" | "box";

export interface HomeSpot {
  id: SpotId;
  at: { x: number; z: number };
  stand: { x: number; z: number };
  /** i18n key: the spot's name on the button and in the room. */
  label: string;
  /** i18n key: the title of the panel it opens. */
  title: string;
}

export const HOME_SPOTS: readonly HomeSpot[] = [
  { id: "wardrobe", at: { x: -2.15, z: 0.1 }, stand: { x: -1.226, z: 0.98 }, label: "world.home.spot.wardrobe", title: "world.home.panel.wardrobe" },
  { id: "characters", at: { x: -0.95, z: -0.86 }, stand: { x: -0.8, z: 0.3 }, label: "world.home.spot.characters", title: "world.home.panel.characters" },
  { id: "shelf", at: { x: 0.95, z: -0.86 }, stand: { x: 0.75, z: 0.3 }, label: "world.home.spot.shelf", title: "world.home.panel.shelf" },
  { id: "focus", at: { x: 2.05, z: 0.35 }, stand: { x: 1.5, z: 1.55 }, label: "world.home.spot.focus", title: "world.home.panel.focus" },
  { id: "play", at: { x: 0, z: 1.55 }, stand: { x: 0, z: 1.7 }, label: "world.home.spot.play", title: "world.home.panel.play" },
  { id: "bed", at: { x: -2.1, z: 2.25 }, stand: { x: -1.05, z: 3.75 }, label: "world.home.spot.bed", title: "world.home.panel.bed" },
  { id: "box", at: { x: 2.35, z: -0.65 }, stand: { x: 1.85, z: 0.1 }, label: "world.home.spot.box", title: "world.home.panel.box" },
];

export function spotById(id: SpotId): HomeSpot {
  const spot = HOME_SPOTS.find((s) => s.id === id);
  if (!spot) throw new Error(`No home spot ${id}`);
  return spot;
}
