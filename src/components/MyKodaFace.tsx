import { kodaPictureId } from "../lib/avatar";
import { useMyPicture } from "../lib/myPicture";
import { KodaFace, type KodaFaceProps } from "./KodaFace";

/** The current profile's character, with KodaFace's Bear fallback before sign-in. */
export function MyKodaFace(props: Omit<KodaFaceProps, "avatar">) {
  const picture = useMyPicture();
  return <KodaFace {...props} avatar={kodaPictureId(picture)} />;
}
