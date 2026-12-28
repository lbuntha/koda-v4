import { Building2 } from "lucide-react";
import { HouseIcon } from "../house/HouseIcon";
import { useHouseStyle } from "../house/houseState";
import { placeById, type CityPlaceId } from "./places";
import { usePlaceThumbs } from "./placeThumbs";

/** A City place as a picture: its own building, or the child's own house as the child styled it. The map and the way both use it. */
export function PlacePicture({ id, learner, className }: { id: CityPlaceId; learner: string; className?: string }) {
  const pictures = usePlaceThumbs();
  const [style] = useHouseStyle(learner);
  if (id === "home") return <HouseIcon look={style.look} paint={style.out} size={54} />;
  return pictures.has(id) ? <img src={pictures.get(id)} alt="" className={className} /> : <Building2 className="size-8" style={{ color: placeById(id).roof }} />;
}
