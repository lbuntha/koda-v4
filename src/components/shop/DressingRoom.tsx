import type { RoomTheme } from "../../lib/shop";
import { cozyRoom } from "./cozyRoom";
import { RUN, WALK, runCycle } from "../../skills/kit/world3d/avatar/walk";
import { useRef, type ReactNode } from "react";
import { World3D, type PlaceBuilder, type PlaceHandle } from "../../skills/kit/world3d/World3D";
import type { KodaMove } from "../kodaMove";
import type { Outfit } from "../../lib/wardrobe";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
import type { MascotState } from "../../lib/kodaFace";

type Actions = { pose?: MascotState; move?: KodaMove | null };
export const room = (actions: { current: Actions }, theme?: RoomTheme): PlaceBuilder<PlaceHandle> => context => {
  const { scene, avatar, motion } = context;
  const { targets, dispose } = cozyRoom(context, theme);
  scene.add(avatar.root);
  let lastMove: KodaMove | null | undefined;
  let started = 0;
  let cheering = false;
  let cheerStart = 0;
  return {
    frame: 1.16,
    turnKoda(by) { avatar.root.rotation.y += by; },
    pickables: () => targets,
    update(_, now) {
      const { pose, move } = actions.current;
      if (move !== lastMove) {
        lastMove = move;
        started = now;
      }
      const elapsed = (now - started) / 1000;
      if (pose === "celebrating" && !cheering) cheerStart = now;
      cheering = pose === "celebrating";
      const hop = cheering ? (now - cheerStart) / 1000 : elapsed;
      const jump = (move === "jump" || cheering) && motion ? Math.max(0, 1.65 * hop - 3.1 * hop ** 2) : 0;
      const phase = motion ? now * WALK.rate / 1000 : 0;
      const run = move === "run";
      const walk = move === "walk";
      const steps = run ? runCycle(motion ? elapsed * RUN.rate : 1)
        : walk && motion ? runCycle(phase, 0) : { stride: walk ? 0.65 : 0, swing: 0, bob: 0 };
      avatar.setPose({
        stride: steps.stride, swing: steps.swing,
        jump: jump + steps.bob,
        lean: run ? RUN.lean : 0,
        blink: motion ? Math.max(0, 1 - (now % 3400) / 115) : 0,
        talk: pose === "speaking" ? 0.55 + Math.sin(phase * 3) * 0.4 : 0,
        tilt: pose === "thinking" ? 0.19 : pose === "listening" ? -0.12 : 0,
        delight: pose === "celebrating" ? 1 : move === "wave" ? 0.86 : 0,
        wave: Math.sin(phase * 2),
      });
    },
    dispose,
  };
};

export default function DressingRoom({ theme, pose, move, ...props }: Actions & {
  theme?: RoomTheme;
  onPick?(id: string): void;
  onReady(handle: PlaceHandle): void; onLost(): void;
  label: string; outfit: Outfit; previewAvatar: KodaAvatarId; fallback: ReactNode;
}) {
  const actions = useRef({ pose, move });
  actions.current = { pose, move };
  return <World3D requireModel build={room(actions, theme)} {...props} />;
}
