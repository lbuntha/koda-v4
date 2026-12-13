import { KodaAvatarActivities } from "../../../components/KodaAvatarActivities";
import type { KodaMove } from "../../../components/CopyKoda";
import type { MascotState } from "../../../lib/kodaFace";

/** Koda's little games on the play mat; Koda in the room acts them out. */
export function PlayPanel(props: { onPose(pose: MascotState): void; onMove(move: KodaMove | null): void }) {
  return <KodaAvatarActivities {...props} />;
}
