import type { Group } from "three";
import type { Wearable, WearableStyle } from "../../lib/wardrobe";
import { buildGarment } from "../../skills/kit/world3d/avatar/garments";
import { buildScooterPiece } from "../../skills/kit/world3d/props/scooter";

/** Something the shop sells that has a shape of its own (a character has a portrait instead). */
export interface Goods {
  kind: Wearable | "ride";
  value: string;
  style?: WearableStyle;
}

/** The thing itself, about `size` across, its middle at the origin: on a shelf, on a poster. */
export const goodsPiece = (three: typeof import("three"), { kind, value, style }: Goods, size: number): Group =>
  kind === "ride" ? buildScooterPiece(three, value, size) : buildGarment(kind, value, style, size);
