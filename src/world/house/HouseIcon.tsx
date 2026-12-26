import { Bath, BedDouble, DoorOpen, Flower2, Music2, NotebookPen, Sofa, Telescope } from "lucide-react";
import type { HouseRoomId } from "../../lib/houseParts";
import { HOUSE_LOOKS, PAINTS, outside, type HouseLookId, type PaintId, type RoofShape } from "./looks";
import { roomById } from "./rooms";

const ROOFS: Record<RoofShape, string> = {
  gable: "M5 25 24 9 43 25Z",
  khmer: "M3 25C12 23 18 17 24 4c6 13 12 19 21 21Z",
  dome: "M8 25a16 15 0 0 1 32 0Z",
  cottage: "M4 25 13 12 24 7l11 5 9 13Z",
  barn: "M5 25 10 14 24 7l14 7 5 11Z",
  mansard: "M7 25 12 10h24l5 15Z",
  flat: "M5 25v-5h38v5Z",
  castle: "M8 25V12h6v4h5v-4h10v4h5v-4h6v13Z",
};

/** A house look as a small picture: its own roof, wall and door colours, painted or not. */
export function HouseIcon({ look, paint, size = 36 }: { look: HouseLookId; paint?: PaintId; size?: number }) {
  const L = outside(look, paint);
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
      <path d="M9 24h30v19H9Z" fill={L.wall} stroke="#5b4b8a" strokeOpacity=".35" />
      <path d={ROOFS[L.top]} fill={L.roof} stroke="#5b4b8a" strokeOpacity=".35" strokeLinejoin="round" />
      <path d="M14 43V31a4 4 0 0 1 8 0v12Z" fill={HOUSE_LOOKS[look].rug} />
      <rect x="27" y="29" width="8" height="7" rx="1.5" fill="#a9def7" stroke="#fff" />
    </svg>
  );
}

const ROOM_ICON: Record<HouseRoomId, typeof Bath> = { bedroom: BedDouble, living: Sofa, bath: Bath, study: NotebookPen, guest: DoorOpen, balcony: Flower2, studio: Music2, terrace: Telescope };

/** A room's picture, in the room's own colour. */
export function RoomIcon({ id }: { id: HouseRoomId }) {
  const Icon = ROOM_ICON[id];
  return <Icon aria-hidden style={{ color: PAINTS[roomById(id).paint].rug }} />;
}
