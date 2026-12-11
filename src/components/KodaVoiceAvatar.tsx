import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { KODA_PORTRAITS } from "../assets/models/kodaAvatars";
import type { KodaAvatarId } from "../lib/kodaAvatarIds";
import type { MascotState } from "../lib/kodaFace";

interface KodaVoiceAvatarProps {
  avatar?: KodaAvatarId;
  state: MascotState;
  energy?: number;
  size: number | string;
}

export function KodaVoiceAvatar({ avatar = "bear", state, energy, size }: KodaVoiceAvatarProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const signals = useRef({ state, energy });
  const reducedMotion = useReducedMotion();
  const [readyAvatar, setReadyAvatar] = useState<KodaAvatarId | null>(null);
  const ready = readyAvatar === avatar && !reducedMotion;

  useEffect(() => {
    signals.current = { state, energy };
  }, [state, energy]);

  useEffect(() => {
    const target = canvas.current;
    if (reducedMotion || !target) return;

    setReadyAvatar(null);
    const controller = new AbortController();
    const showPortrait = (event: Event) => {
      event.preventDefault();
      controller.abort();
      setReadyAvatar(null);
    };
    target.addEventListener("webglcontextlost", showPortrait);

    void import("./kodaVoiceAvatarScene")
      .then(({ mountKodaVoiceAvatar }) =>
        mountKodaVoiceAvatar(target, signals, controller.signal, () => setReadyAvatar(avatar), avatar),
      )
      .catch(() => {
        if (!controller.signal.aborted) setReadyAvatar(null);
      });

    return () => {
      target.removeEventListener("webglcontextlost", showPortrait);
      controller.abort();
    };
  }, [avatar, reducedMotion]);

  return (
    <span aria-hidden="true" className="relative block shrink-0" style={{ width: size, height: size }}>
      <img
        src={KODA_PORTRAITS[avatar]}
        alt=""
        draggable={false}
        className="absolute inset-0 size-full object-contain"
        hidden={ready}
      />
      <canvas
        key={avatar}
        ref={canvas}
        className="pointer-events-none absolute inset-0 size-full"
        style={{ visibility: ready ? "visible" : "hidden" }}
      />
    </span>
  );
}
