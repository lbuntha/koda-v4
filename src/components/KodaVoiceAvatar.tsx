import { useEffect, useMemo, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { useSession } from "../lib/sync";
import { useShopTick } from "../lib/shop";
import { currentOutfit } from "../skills/kit/world3d/avatar/outfit";
import { KodaFullBody } from "./KodaFullBody";
import type { KodaAvatarId } from "../lib/kodaAvatarIds";
import type { MascotState } from "../lib/kodaFace";

interface KodaVoiceAvatarProps {
  avatar?: KodaAvatarId;
  state: MascotState | "waving";
  energy?: number;
  size: number | string;
}

export function KodaVoiceAvatar({ avatar = "bear", state, energy, size }: KodaVoiceAvatarProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const signals = useRef({ state, energy });
  const reducedMotion = !!useReducedMotion();
  const learner = useSession()?.learnerId;
  const tick = useShopTick();
  // A balance change should not restart lip sync. Only rebuild on a visual change.
  const { hat, glasses, top, pants, shoes, hatStyle, glassesStyle, topStyle, pantsStyle, shoesStyle } = useMemo(() => currentOutfit(learner), [learner, tick]);
  const [readyAvatar, setReadyAvatar] = useState<KodaAvatarId | null>(null);
  const ready = readyAvatar === avatar;

  useEffect(() => {
    signals.current = { state, energy };
  }, [state, energy]);

  useEffect(() => {
    const target = canvas.current;
    if (!target) return;

    setReadyAvatar(null);
    const controller = new AbortController();
    const showStill = (event: Event) => {
      event.preventDefault();
      controller.abort();
      setReadyAvatar(null);
    };
    target.addEventListener("webglcontextlost", showStill);

    void import("./kodaVoiceAvatarScene")
      .then(({ mountKodaVoiceAvatar }) =>
        mountKodaVoiceAvatar(target, signals, controller.signal, () => setReadyAvatar(avatar), avatar,
          { hat, glasses, top, pants, shoes, hatStyle, glassesStyle, topStyle, pantsStyle, shoesStyle }, reducedMotion),
      )
      .catch(() => {
        if (!controller.signal.aborted) setReadyAvatar(null);
      });

    return () => {
      target.removeEventListener("webglcontextlost", showStill);
      controller.abort();
    };
  }, [avatar, reducedMotion, hat, glasses, top, pants, shoes, hatStyle, glassesStyle, topStyle, pantsStyle, shoesStyle]);

  return (
    <span aria-hidden="true" className="relative block shrink-0" style={{ width: size, height: size }}>
      {!ready && <KodaFullBody avatar={avatar} outfit={{ hat, glasses, top, pants, shoes, hatStyle, glassesStyle, topStyle, pantsStyle, shoesStyle }} />}
      <canvas
        key={avatar}
        ref={canvas}
        className="pointer-events-none absolute inset-0 size-full"
        style={{ visibility: ready ? "visible" : "hidden" }}
      />
    </span>
  );
}
