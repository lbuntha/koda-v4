import { RUN, WALK, runCycle } from "../../skills/kit/world3d/avatar/walk";
import { useRef, type ReactNode } from "react";
import { World3D, type PlaceBuilder, type PlaceHandle } from "../../skills/kit/world3d/World3D";
import type { KodaMove } from "../CopyKoda";
import type { Outfit } from "../../lib/wardrobe";
import type { KodaAvatarId } from "../../lib/kodaAvatarIds";
import type { MascotState } from "../../lib/kodaFace";

type Actions = { pose?: MascotState; move?: KodaMove | null };
const room = (actions: { current: Actions }): PlaceBuilder<PlaceHandle> => ({ scene, camera, avatar, three, motion }) => {
  const light = new three.DirectionalLight(0xfff2dd, 2);
  light.position.set(3, 5, 4);
  scene.add(avatar.root, light, new three.HemisphereLight(0xffffff, 0xdad4ff, 1.8));
  const platform = new three.Mesh(new three.CylinderGeometry(0.66, 0.69, 0.06, 48), new three.MeshStandardMaterial({ color: "#c3b9f8" }));
  platform.position.y = -0.03;
  scene.add(platform);
  camera.position.set(0, 1.31, 3.54);
  camera.lookAt(0, 0.95, 0);
  let lastMove: KodaMove | null | undefined;
  let started = 0;
  const targets = new Map();
  return {
    orbit: { target: { x: 0, y: 0.95, z: 0 }, yawLimit: Math.PI, minPitch: 0, maxPitch: 0.5 },
    pickables: () => targets,
    update(_, now) {
      const { pose, move } = actions.current;
      if (move !== lastMove) {
        lastMove = move;
        started = now;
      }
      const elapsed = (now - started) / 1000;
      const jump = move === "jump" && motion ? Math.max(0, 1.65 * elapsed - 3.1 * elapsed ** 2) : 0;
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
    dispose() {
      platform.geometry.dispose();
      platform.material.dispose();
    },
  };
};

export default function DressingRoom({ pose, move, ...props }: Actions & {
  label: string; outfit: Outfit; previewAvatar: KodaAvatarId; fallback: ReactNode;
}) {
  const actions = useRef({ pose, move });
  actions.current = { pose, move };
  return <World3D build={room(actions)} {...props} />;
}
